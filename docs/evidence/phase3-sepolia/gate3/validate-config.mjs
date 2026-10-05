import {build} from '../../../../frontend/node_modules/esbuild/lib/main.js';
import {loadEnv} from '../../../../frontend/node_modules/vite/dist/node/index.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../../../../frontend/',import.meta.url).pathname;
const expected={registryAddress:'0xd41e0f22c003f6df0f6ff6a69b279a6d29dc2c3e',mockUSDCAddress:'0xb6e887c91aee5bf543545ccdf2df717844ecd609',coordinatorAddress:'0x3af777bfc0679574ce946be46b2a2b4464cee2bf',stakingAddress:'0x6308117261a2c2fe9229d5203a186a8dd1f70926'};
const results=[];
for(const DEV of [true,false]){
 const env={...loadEnv(DEV?'development':'production',root,'VITE_'),DEV,PROD:!DEV};
 const result=await build({entryPoints:[root+'src/blockchain/config.ts'],bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.env':JSON.stringify(env)}});
 const module=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
 const config=module.readReviewerConfig();assert(config);assert.equal(config.chainId,11155111);
 for(const [key,value] of Object.entries(expected))assert.equal(config[key].toLowerCase(),value);
 assert.equal(config.coordinatorDeploymentBlock,11850586n);
 results.push({mode:DEV?'development':'production',config});
}
fs.writeFileSync(new URL('./config-validation.json',import.meta.url),JSON.stringify({status:'PASS',results},(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n');
console.log('Actual config parser DEV + PROD PASS');
