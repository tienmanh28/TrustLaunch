// Planning only. Never approves a window or mutates the manifest.
import {schedule} from '../src/preflight/phase5Execution';
try{if(process.argv.length>3)throw Error('Pass zero or one exact future UTC anchor');console.log(JSON.stringify(schedule(process.argv[2]),null,2));}catch{console.error('BLOCKED: future exact UTC anchor with >=15min lead required; no window approved');process.exitCode=1;}
