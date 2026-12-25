import {useCallback,useEffect,useRef,useState} from 'react';
import {keccak256,type Address} from 'viem';
import {inspectProvider,selectWalletProvider,watchProviderChanges,type SelectedWalletProvider,type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {readableError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import {hash,uint} from '../../indexer/governance/model';
import type {GovernanceGateway} from './gateway';
import type {Action,Dashboard,Journal,Prepared} from './model';
import {address} from './model';
import {messages} from '../../i18n';

const t = () => messages('full').useGovernance;

export const journalKey=(gateway:GovernanceGateway)=>'trustlaunch:governance:'+keccak256(new TextEncoder().encode(JSON.stringify(gateway.config.manifest)));
export function loadJournal(gateway:GovernanceGateway):Journal|undefined {
  try {
    const r=JSON.parse(sessionStorage.getItem(journalKey(gateway))??'null');if(!r)return;
    if(!['awaiting_signature','pending','submission_unknown','confirmation_unknown'].includes(r.phase)||!r.prepared||!hash(r.prepared.blockHash)||r.hash!==undefined&&!hash(r.hash))throw new Error('Journal invalid');
    const plan=gateway.plan(r.prepared.input);address(r.prepared.sender);uint(r.prepared.blockNumber);
    if(plan.target!==r.prepared.to||plan.data!==r.prepared.data)throw new Error('Journal target mismatch');return r;
  }catch{return {phase:'submission_unknown'};}
}
export function useGovernance(gateway:GovernanceGateway,governor:Address) {
  const [data,setData]=useState<Dashboard>(),[wallet,setWallet]=useState<WalletDiagnostic>(),[preview,setPreview]=useState<Prepared>();
  const [error,setError]=useState(''),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[tx,setTx]=useState<TransactionUpdate>({phase:'idle'});
  const [journal,setJournal]=useState<Journal|undefined>(()=>loadJournal(gateway));
  const provider=useRef<SelectedWalletProvider|undefined>(undefined),sender=useRef<Address|undefined>(undefined),watch=useRef<(()=>void)|undefined>(undefined);
  const mounted=useRef(true),epoch=useRef(0),reads=useRef(0),op=useRef(false),pending=useRef(journal);
  const persist=(value:Journal|undefined,required=false)=>{
    const write=()=>value?sessionStorage.setItem(journalKey(gateway),JSON.stringify(value)):sessionStorage.removeItem(journalKey(gateway));
    if(required)write();pending.current=value;if(mounted.current)setJournal(value);
    if(!required)try{write();}catch{if(mounted.current)setError(t().contextNotSaved);}
  };
  const refresh=useCallback(async()=>{
    const id=++reads.current;if(mounted.current){setLoading(true);setPreview(undefined);}
    try{const result=await gateway.read(sender.current,governor);if(mounted.current&&id===reads.current){setData(result);setError('');}}
    catch(e){if(mounted.current&&id===reads.current){setData(undefined);setError(readableError(e));}}
    finally{if(mounted.current&&id===reads.current)setLoading(false);}
  },[gateway,governor]);
  const inspect=useCallback(async()=>{
    if(!provider.current)return;const version=epoch.current;
    try{const w=await inspectProvider(provider.current,31337);if(mounted.current&&version===epoch.current){sender.current=w.account;setWallet(w);void refresh();}}
    catch{if(mounted.current&&version===epoch.current){sender.current=undefined;setWallet(undefined);void refresh();}}
  },[refresh]);
  const bind=useCallback((p:SelectedWalletProvider)=>{
    provider.current=p;watch.current?.();watch.current=watchProviderChanges(p.provider,()=>{
      ++epoch.current;++reads.current;sender.current=undefined;setWallet(undefined);setPreview(undefined);setData(undefined);void inspect();
    });
  },[inspect]);
  useEffect(()=>{
    mounted.current=true;void refresh();void selectWalletProvider(31337).then(p=>{if(mounted.current){bind(p);return inspect();}}).catch(()=>{});
    return()=>{mounted.current=false;++epoch.current;++reads.current;watch.current?.();};
  },[gateway,refresh,bind,inspect]);
  const connect=async()=>{
    if(op.current)return;op.current=true;setBusy(true);setError('');
    try{const p=await selectWalletProvider(31337,provider.current);bind(p);await reconnectWallet(async()=>p,31337);await inspect();}
    catch(e){setError(readableError(e));}finally{op.current=false;if(mounted.current)setBusy(false);}
  };
  const prepare=async(input:Action)=>{
    if(op.current||pending.current||!wallet?.account||!provider.current||!data||loading)return;
    op.current=true;setBusy(true);setError('');setPreview(undefined);const version=epoch.current;
    try{const p=await gateway.prepare(input,provider.current,wallet.account,()=>mounted.current&&epoch.current===version);if(mounted.current&&epoch.current===version)setPreview(p);}
    catch(e){if(mounted.current)setError(readableError(e));}finally{op.current=false;if(mounted.current)setBusy(false);}
  };
  const confirm=async()=>{
    if(op.current||pending.current||!preview||!provider.current)return;op.current=true;setBusy(true);setError('');const p=preview,version=epoch.current;setPreview(undefined);setTx({phase:'idle'});
    const update=(u:TransactionUpdate)=>{
      if(mounted.current)setTx(old=>({...u,hash:u.hash??old.hash}));
      if(['awaiting_signature','pending','submission_unknown','confirmation_unknown'].includes(u.phase))persist({prepared:p,hash:u.hash??pending.current?.hash,phase:u.phase},u.phase==='awaiting_signature');
      if(['confirmed','reverted','user_rejected'].includes(u.phase))persist(undefined);
      if(['confirmed','reverted'].includes(u.phase)&&mounted.current)void refresh();
    };
    try{await gateway.send(p,provider.current,update,()=>mounted.current&&epoch.current===version);}
    catch(e){if(mounted.current)setError(readableError(e));}
    finally{op.current=false;if(mounted.current)setBusy(false);}
  };
  const recheck=async()=>{
    const r=pending.current;if(op.current||!r?.hash||!r.prepared)return;op.current=true;setBusy(true);setError('');
    try{const receipt=await gateway.recheck(r.hash,r.prepared);setTx({phase:receipt.status==='success'?'confirmed':'reverted',hash:r.hash});persist(undefined);await refresh();}
    catch{setError(t().recheckFailed);}finally{op.current=false;if(mounted.current)setBusy(false);}
  };
  useEffect(()=>{
    if(busy||preview||journal||!data?.proposals.some(p=>p.state==='Queued'))return;
    const timer=setInterval(()=>void refresh(),4000);return()=>clearInterval(timer);
  },[busy,preview,journal,data,refresh]);
  const reason=journal?t().previousUnresolved:loading?t().readingState:!data?t().unavailable:!wallet?.account?'Wallet disconnected.':wallet.detectedChainId!==31337?t().wrongChain:'';
  return {data,wallet,preview,error,loading,busy,tx,journal,reason,refresh,connect,prepare,confirm,recheck,clearPreview:()=>setPreview(undefined)};
}
