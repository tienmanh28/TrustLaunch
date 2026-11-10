import {requireFullDapp} from '../../app/presentation';
import {configuredChainId} from '../../blockchain/config';
import {validateManifest,type Manifest} from '../../indexer/governance/model';
export type GovernanceConfig=Readonly<{chainId:31337;rpcUrl:string;manifest:Manifest}>;
export function requireGovernanceDevelopment(){requireFullDapp();if(!import.meta.env.DEV)throw new Error('Governance chỉ Full DApp development.');}
export function validateGovernanceConfig(input:GovernanceConfig):GovernanceConfig {
  requireGovernanceDevelopment();const u=new URL(input.rpcUrl);
  if(input.chainId!==31337||u.protocol!=='http:'||!['127.0.0.1','localhost'].includes(u.hostname)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw new Error('Chỉ hỗ trợ Anvil loopback31337.');
  const manifest=validateManifest(input.manifest);
  if(!manifest.contracts.some(c=>c.kind==='TimelockedProtocolGovernor'))throw new Error('UI V1 cần sandbox/Timelock manifest.');
  return Object.freeze({chainId:31337,rpcUrl:u.href,manifest});
}
export function readGovernanceConfig():GovernanceConfig|undefined {
  try{
    if(configuredChainId()!==31337||import.meta.env.VITE_GOVERNANCE_API_AVAILABLE!=='1')return;
    return validateGovernanceConfig({chainId:31337,rpcUrl:import.meta.env.VITE_GOVERNANCE_RPC_URL??'',manifest:JSON.parse(import.meta.env.VITE_GOVERNANCE_MANIFEST??'')});
  }catch{return;}
}
