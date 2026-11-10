import {readFileSync} from 'node:fs';
import {Database} from 'bun:sqlite';
import {validateManifest} from '../src/indexer/governance/model';
import {GovernanceStore} from '../src/indexer/governance/store';
import {GovernanceRpcSource} from '../src/indexer/governance/source';
import {GovernanceIndexer} from '../src/indexer/governance/sync';
import {governanceServer} from '../src/indexer/governance/api';

async function main() {
  if(process.env.GOV_INDEX_MODE!=='local'||process.env.NODE_ENV==='production')throw new Error('Development only');
  const manifestPath=process.env.GOV_INDEX_MANIFEST,dbPath=process.env.GOV_INDEX_DB,rpc=process.env.GOV_INDEX_RPC_URLS;
  const port=process.env.GOV_INDEX_API_PORT??'8790';
  if(!manifestPath||!dbPath||!rpc||!/^\d+$/.test(port)||Number(port)<1||Number(port)>65535)throw new Error('Explicit local configuration required');
  const manifest=validateManifest(JSON.parse(readFileSync(manifestPath,'utf8')));
  const source=new GovernanceRpcSource(manifest,rpc.split(','));
  const db=new Database(dbPath);let server:ReturnType<typeof governanceServer>|undefined;
  try {
    const index=new GovernanceIndexer(new GovernanceStore(db,manifest),source);await index.refresh();
    server=governanceServer(index);server.listen(Number(port),'127.0.0.1',()=>console.log('Local Governance read API ready'));
    server.once('error',()=>{console.error('Governance API cannot listen');db.close();process.exitCode=1;});
    process.once('SIGTERM',()=>server!.close(()=>db.close()));
    process.once('SIGINT',()=>server!.close(()=>db.close()));
  }catch(e){db.close();throw e;}
}
void main().catch(()=>{console.error('Governance indexer unavailable; verify local configuration and canonical RPC');process.exitCode=1;});
