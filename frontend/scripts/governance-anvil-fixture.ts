import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {encodeFunctionData,type Abi,type Address,type Hex} from 'viem';
import {startVestingFixture} from './vesting-anvil-fixture';
import {validateManifest} from '../src/indexer/governance/model';

export async function startGovernanceFixture() {
  const f=await startVestingFixture();
  try {
    const artifact=(name:string)=>JSON.parse(readFileSync(resolve(import.meta.dirname,`../../contracts/out/${name}.sol/${name}.json`),'utf8')) as {abi:Abi;bytecode:{object:Hex}};
    const deploy=async(name:string,args:readonly unknown[])=> {
      const a=artifact(name),tx=await f.wallet.deployContract({abi:a.abi,bytecode:a.bytecode.object,args,account:f.data.deployer});
      const r=await f.client.waitForTransactionReceipt({hash:tx});if(r.status!=='success'||!r.contractAddress)throw new Error('Local fixture deployment failed');return r.contractAddress;
    };
    const unit=10n**18n;
    const asset=await deploy('GovernanceVotesFixture',[[f.data.deployer,f.data.caller],[600n*unit,400n*unit]]);
    const voting=await deploy('ProtocolGovernor',[asset,1,20,0,4]);
    const bootstrap=await deploy('SandboxGovernanceBootstrap',[asset,1,20,0,4,3600]);
    const bootAbi=artifact('SandboxGovernanceBootstrap').abi;
    const read=(name:string)=>f.client.readContract({address:bootstrap,abi:bootAbi,functionName:name}) as Promise<Address>;
    const [timed,timelock,config]=await Promise.all([read('governor'),read('timelock'),read('config')]);
    const write=async(address:Address,name:string,fn:string,args:readonly unknown[],account=f.data.deployer)=> {
      const hash=await f.wallet.writeContract({address,abi:artifact(name).abi,functionName:fn,args,account});
      const receipt=await f.client.waitForTransactionReceipt({hash});if(receipt.status!=='success')throw new Error('Fixture transaction reverted');return receipt;
    };
    await write(asset,'GovernanceVotesFixture','delegate',[f.data.deployer]);
    await write(asset,'GovernanceVotesFixture','delegate',[f.data.caller],f.data.caller);
    const manifest=validateManifest({chainId:31337,deploymentBlock:'0',votingAsset:asset,contracts:[
      {kind:'ProtocolGovernor',address:voting},{kind:'TimelockedProtocolGovernor',address:timed},
      {kind:'TimelockController',address:timelock},{kind:'SandboxGovernanceConfig',address:config}]});
    const payload=(size:bigint)=>({targets:[config],values:[0n],data:[encodeFunctionData({abi:artifact('SandboxGovernanceConfig').abi,functionName:'setDisplayPageSize',args:[size]})]});
    return {...f,asset,voting,timed,timelock,config,bootstrap,manifest,artifact,write,payload};
  }catch(e){await f.stop();throw e;}
}
