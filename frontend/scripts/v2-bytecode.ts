/** Compare the compiled v2 contracts with the reviewed pins, or rewrite the pins with --write after an approved source change. */
import {resolve} from 'node:path';
import {bytecodePins, DEPLOYMENTS, json, loadArtifacts, parseArgs, requirePins, writeAtomic} from './v2-common';

const args = parseArgs(process.argv.slice(2), ['write'], []), artifacts = loadArtifacts();
if (args.write) writeAtomic(resolve(DEPLOYMENTS, 'v2-bytecode.json'), `${json({schemaVersion: 1, compiler: 'solc 0.8.30, prague, optimizer 200 runs', contracts: bytecodePins(artifacts)})}\n`);
requirePins(artifacts);
console.log(json(bytecodePins(artifacts)));
