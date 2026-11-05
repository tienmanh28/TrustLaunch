// Offline browser fixture: isolated public-address journal; ALL upstream RPC disabled.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {digest,PROFILE} from '../src/preflight/phase5Sepolia';
import {startAcceptanceServer} from './serve-phase5-sepolia';
const path=resolve(import.meta.dirname,'../../docs/phase5-sepolia-preflight/MANIFEST.proposed.json');
Object.assign(process.env,{NODE_ENV:'test',P510_TEST_SESSION:'1',P510_OPT_IN:'1',P510_PROFILE:PROFILE,P510_MANIFEST:path,P510_MANIFEST_SHA256:digest(readFileSync(path,'utf8'))});
globalThis.fetch=async()=>{throw Error('Offline fixture denies upstream RPC');};
void startAcceptanceServer().catch(()=>{console.error('Offline readiness fixture rejected');process.exitCode=1;});
