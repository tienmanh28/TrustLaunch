// Dedicated loopback frontend + read-only event API, deliberately separate from Anvil and production Vite.
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Abi} from 'viem';
import {CANDIDATE,CHAIN,PROFILE,configure,rpcPair} from '../src/preflight/phase5Sepolia';
import {assertLoopbackRequest,indexSepoliaEvents,verifySandboxRoles} from '../src/preflight/phase5Readiness';
async function main(){
  if(process.env.NODE_ENV==='production'||process.env.P510_PROFILE!==PROFILE||process.env.P510_OPT_IN!=='1')throw Error('Explicit development/test profile required');
  const path=process.env.P510_MANIFEST,sha=process.env.P510_MANIFEST_SHA256;if(!path||!sha)throw Error('Pinned manifest required');
  const raw=readFileSync(path,'utf8'),config=configure(raw,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:sha,origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
  const sources=[config.manifest.network.rpcA,config.manifest.network.rpcB],pair=rpcPair(config,sources);
  const abis=Object.fromEntries(config.manifest.contracts.map(c=>[c.name,JSON.parse(readFileSync(resolve(import.meta.dirname,`../../contracts/out/${c.name}.sol/${c.name}.json`),'utf8')).abi])) as Record<string,Abi>;
  const html='<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Phase 5 Sepolia — read-only readiness</title><h1>Sepolia sandbox readiness</h1><p>Chain11155111 · Development only · Signing disabled · PROD-REPUTATION-001 OPEN</p><p>Contracts/wallets/window/budget remain pending. This panel never connects a wallet.</p><button id="load">Read readiness</button><button id="events">Read governance events</button><pre id="report">No RPC requested by page load.</pre><script src="/blocked"></script></html>';
  // No browser provider access or RPC forwarding. Same-origin GET health uses only the pinned manifest.
  const page=html.replace('<script src="/blocked"></script>','<script>document.getElementById("load").onclick=async()=>{document.getElementById("report").textContent=JSON.stringify(await (await fetch("/api/phase5/health")).json(),null,2)};document.getElementById("events").onclick=async()=>{document.getElementById("report").textContent=JSON.stringify(await (await fetch("/api/phase5/events")).json(),null,2)}</script>');
  const script=page.match(/<script>(.*?)<\/script>/)![1],scriptHash=createHash('sha256').update(script).digest('base64');
  let busy=false;
  const server=createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'sha256-"+scriptHash+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    try{assertLoopbackRequest(req.method??'',req.headers.host,req.headers.origin,req.url??'');if(req.headers['sec-fetch-site']==='cross-site')throw Error('Cross-site request denied');
      if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page);return;}
      res.setHeader('Content-Type','application/json');
      if(req.url==='/api/phase5/health'){res.end(JSON.stringify({chainId:CHAIN,manifestSHA256:sha,signingAllowed:false,executionAllowed:false,contracts:config.manifest.contracts.map(c=>({name:c.name,address:c.address,status:'NOT_LIVE_VERIFIED'})),wallets:'PENDING',eventsAPI:'/api/phase5/events',noAutomaticRPC:true}));return;}
      if(busy){res.statusCode=503;res.end('{"status":"busy"}');return;}
      busy=true;try{const start=process.env.P510_EVENTS_FROM;if(!start||!/^\d+$/.test(start))throw Error('Explicit event start required');
        const result={...(await indexSepoliaEvents(config,pair,abis,BigInt(start))),roles:await verifySandboxRoles(config,pair,abis)};res.end(JSON.stringify(result,(_,v)=>typeof v==='bigint'?v.toString():v));}
      catch{res.statusCode=503;res.end('{"status":"unavailable","signingAllowed":false,"reason":"Verified deployment evidence and canonical event window required"}');}finally{busy=false;}
    }catch{res.statusCode=403;res.end('{"status":"denied","signingAllowed":false}');}
  });
  server.listen(4337,'127.0.0.1',()=>console.log('Readiness only: http://127.0.0.1:4337; signing disabled'));
  server.on('error',()=>{console.error('Loopback readiness server unavailable');process.exitCode=1;});for(const signal of ['SIGTERM','SIGINT'] as const)process.once(signal,()=>server.close());
}
void main().catch(()=>{console.error('Sepolia readiness configuration rejected');process.exitCode=1;});
