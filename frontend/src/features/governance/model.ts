import {decodeFunctionData,getAddress,isAddress,zeroAddress,type Address,type Hash,type Hex,formatUnits} from 'viem';
import {governanceContracts} from '../../indexer/governance/bindings';
import {uint,type Block} from '../../indexer/governance/model';
import {messages} from '../../i18n';

const t = () => messages('sepolia').governanceModel;
export type Mode='ProtocolGovernor'|'TimelockedProtocolGovernor';
export const states=['Pending','Active','Canceled','Defeated','Succeeded','Queued','Expired','Executed'] as const;
export interface Proposal {
  governor:Address;mode:Mode;id:string;description:string;proposer:Address;targets:Address[];values:bigint[];calldatas:Hex[];
  size:bigint|null;state:typeof states[number];snapshot:bigint;deadline:bigint;votes:readonly bigint[];quorum:bigint|null;
  eta:bigint;operationId:Hash|null;ready:boolean;done:boolean;hasVoted:boolean;snapshotPower:bigint|null;
}
export interface Dashboard {
  block:Block;apiBlock:bigint;proposals:Proposal[];pageSize:bigint;minDelay:bigint;balance:bigint;power:bigint;delegate:Address;
  decimals:number;symbol:string;threshold:bigint;thresholdPower:bigint;
}
export type Action={kind:'delegate'|'propose'|'vote'|'queue'|'execute';governor:Address;delegate?:string;size?:string;description?:string;proposalId?:string;support?:0|1|2};
export interface Prepared {input:Action;sender:Address;to:Address;data:Hex;blockNumber:string;blockHash:Hash}
export type Journal={prepared?:Prepared;hash?:Hash;phase:string};
export const equal=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
export function allowedPageSize(value:string) {const n=BigInt(uint(value));if(n<1n||n>100n)throw new Error(t().pageSizeRange);return n;}
export function address(value:string):Address {if(!isAddress(value)||equal(value,zeroAddress))throw new Error(t().badAddress);return getAddress(value);}
export function decodeSandbox(p:{targets:Address[];values:bigint[];calldatas:Hex[]},sandbox:Address):bigint {
  if(p.targets.length!==1||p.values.length!==1||p.calldatas.length!==1||!equal(p.targets[0],sandbox)||p.values[0]!==0n||p.calldatas[0].length!==74)throw new Error(t().proposalNotAllowed);
  const decoded=decodeFunctionData({abi:governanceContracts.SandboxGovernanceConfig.abi,data:p.calldatas[0]});
  if(decoded.functionName!=='setDisplayPageSize')throw new Error(t().selectorNotAllowed);
  return allowedPageSize(String(decoded.args[0]));
}
export const tokenAmount=(value:bigint,decimals:number)=>formatUnits(value,decimals);
export const remaining=(p:Proposal,b:Block)=>p.eta>b.timestamp?(p.eta-b.timestamp).toString():'0';
