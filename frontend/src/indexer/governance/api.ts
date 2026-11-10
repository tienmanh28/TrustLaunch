import {createServer} from 'node:http';
import {sendJson,withRequestBoundary} from '../httpBoundary';
import {isAddress} from 'viem';
import {json,uint} from './model';
import type {GovernanceIndexer} from './sync';

export async function governanceResponse(index:GovernanceIndexer,method:string,url:URL) {
  if(method!=='GET')return {status:405,body:{error:'GET required'}};
  const root='/api/governance';
  const detail=new RegExp('^'+root+'/proposals/(0x[0-9a-fA-F]{40})/([0-9]+)$').exec(url.pathname);
  if(![root+'/proposals',root+'/events',root+'/sandbox',root+'/health'].includes(url.pathname)&&!detail)return {status:404,body:{error:'Not found'}};
  let offset=0,limit=50;
  try {
    for(const key of url.searchParams.keys())if(!['offset','limit'].includes(key)||url.searchParams.getAll(key).length!==1)throw new Error();
    const off=url.searchParams.get('offset')??'0',lim=url.searchParams.get('limit')??'50';
    if(!/^(0|[1-9][0-9]*)$/.test(off)||!/^[1-9][0-9]*$/.test(lim))throw new Error();
    offset=Number(off);limit=Number(lim);if(!Number.isSafeInteger(offset)||offset>100000||limit>100||!Number.isSafeInteger(limit))throw new Error();
    if(detail){if(!isAddress(detail[1]))throw new Error();uint(detail[2]);}
  }catch{return {status:400,body:{error:'Invalid query'}};}
  try {
    const asOf=await index.refresh(),states=index.store.states();
    let data:unknown;
    if(detail){data=states.find(s=>s.proposalId===detail[2]&&s.governor?.toLowerCase()===detail[1].toLowerCase());if(!data)return {status:404,body:{error:'Proposal not indexed'}};}
    else if(url.pathname.endsWith('/proposals'))data=states.filter(s=>s.proposalId!==undefined).slice(offset,offset+limit);
    else if(url.pathname.endsWith('/events'))data=index.store.events(offset,limit);
    else if(url.pathname.endsWith('/sandbox'))data=states.find(s=>s.kind==='sandbox')??null;
    else data={indexedBlock:index.store.cursor()?.number,contracts:index.store.manifest.contracts};
    return {status:200,body:JSON.parse(json({schemaVersion:1,chainId:31337,status:'canonical-as-of',finalized:false,asOf,data}))};
  }catch{return {status:503,body:{status:'unavailable',error:'Canonical governance reconciliation unavailable; cached state is not current'}};}
}
export function governanceServer(index:GovernanceIndexer) {
  return createServer(withRequestBoundary(async(req,res)=> {
    let url:URL;
    try {if(!req.url?.startsWith('/')||req.url.startsWith('//'))throw new Error();url=new URL(req.url,'http://127.0.0.1');}
    catch{return sendJson(res,400,{error:'Invalid URL'});}
    const result=await governanceResponse(index,req.method??'',url);sendJson(res,result.status,result.body);
  }));
}
