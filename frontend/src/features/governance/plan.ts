import {encodeFunctionData,keccak256,type Abi,type Address} from 'viem';
import {governanceContracts} from '../../indexer/governance/bindings';
import {uint} from '../../indexer/governance/model';
import {votingAssetBinding} from './walletBindings';
import {address,allowedPageSize,equal,type Action,type Mode} from './model';
import {messages} from '../../i18n';

const t = () => messages('sepolia').governancePlan;
const digest=(s:string)=>keccak256(new TextEncoder().encode(s));
/** Shared unsigned payload planning; contains no RPC, wallet, or environment configuration. */
export function planGovernance(governors: readonly {address:Address;kind:Mode}[], sandbox:Address, votingAsset:Address, input:Action) {
  const governor=(value:Address)=>{const g=governors.find(x=>equal(x.address,value));if(!g)throw new Error(t().governorNotInManifest);return g;};
    const keys:Record<Action['kind'],string[]>={delegate:['delegate'],propose:['size','description'],vote:['proposalId','support'],queue:['proposalId','size','description'],execute:['proposalId','size','description']};
    if(!keys[input.kind]||Object.entries(input).some(([k,v])=>v!==undefined&&!['kind','governor',...keys[input.kind]].includes(k)))throw new Error(t().extraFields);
    const g=governor(address(input.governor));let target=g.address,abi:Abi=governanceContracts[g.kind].abi as Abi,fn:string,args:readonly unknown[];
    const payload=()=>{const size=allowedPageSize(input.size??'');if(typeof input.description!=='string'||!input.description.trim()||input.description.length>1000)throw new Error(t().descriptionLength);
      return {targets:[sandbox],values:[0n],data:[encodeFunctionData({abi:governanceContracts.SandboxGovernanceConfig.abi,functionName:'setDisplayPageSize',args:[size]})]};};
    if(input.kind==='delegate'){target=votingAsset;abi=votingAssetBinding.abi as Abi;fn='delegate';args=[address(input.delegate??'')];}
    else if(input.kind==='propose'){const p=payload();fn='propose';args=[p.targets,p.values,p.data,input.description];}
    else if(input.kind==='vote'){uint(input.proposalId);if(![0,1,2].includes(input.support!))throw new Error('Invalid vote.');fn='castVote';args=[BigInt(input.proposalId!),input.support];}
    else if(input.kind==='queue'||input.kind==='execute'){if(g.kind!=='TimelockedProtocolGovernor')throw new Error(t().votingOnly);const p=payload();fn=input.kind;args=[p.targets,p.values,p.data,digest(input.description!)];uint(input.proposalId);}
    else throw new Error('Unknown Governance operation.');
    return {g,target,abi,fn,args,data:encodeFunctionData({abi,functionName:fn,args})};
}
