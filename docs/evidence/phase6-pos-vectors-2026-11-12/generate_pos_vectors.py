"""Independent stdlib reference; never imports/runs TypeScript or viem."""
import hashlib
import json
from pathlib import Path
import ssl
import struct
import sys

OUT = Path('/tmp/trustlaunch-p6-pos01-20261112')
FIXTURE = Path('/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112/frontend/src/features/lab/posModel.fixtures.ts')
VD = b'TrustLaunch:PoS:validators:v1\0'
TD = b'TrustLaunch:PoS:ticket:v1\0'
N = 2**256
MAX = N - 1
SEED = '0x' + bytes(range(32)).hex()
ALT_SEED = '0x' + 'ff' * 32

def hx(data):
    return '0x' + data.hex()

def snapshot(validators):
    raw = VD + struct.pack('>H', len(validators))
    total = sum(int(v['stake']) for v in validators if v['eligible'])
    assert 0 < total <= MAX
    weights = []
    prefix = 0
    for v in validators:
        ident = v['id'].encode('ascii')
        stake = int(v['stake'])
        assert 0 <= stake <= MAX
        raw += struct.pack('>B', len(ident)) + ident
        raw += struct.pack('>B', int(v['eligible'])) + stake.to_bytes(32, 'big')
        weight = stake if v['eligible'] else 0
        weights.append({'id': v['id'], 'weight': str(weight), 'lower': str(prefix), 'upper': str(prefix + weight)})
        prefix += weight
    return {'bytes': hx(raw), 'hash': hx(hashlib.sha256(raw).digest()), 'total': str(total),
            'limit': str(N // total * total), 'weights': weights}

def draw(seed, snap_hash, round_index, counter):
    raw = TD + bytes.fromhex(seed[2:]) + bytes.fromhex(snap_hash[2:]) + struct.pack('>QI', round_index, counter)
    digest = hashlib.sha256(raw).digest()
    return {'round': str(round_index), 'counter': counter, 'bytes': hx(raw), 'hash': hx(digest), 'value': str(int.from_bytes(digest, 'big'))}

def select(validators, seed, snap, round_index):
    total = int(snap['total'])
    limit = N // total * total
    trace = []
    for counter in range(128):
        d = draw(seed, snap['hash'], round_index, counter)
        x = int(d['value'])
        accepted = x < limit
        trace.append({**d, 'accepted': accepted, 'ticket': str(x % total) if accepted else None})
        if accepted:
            ticket = x % total
            for index, w in enumerate(snap['weights']):
                if int(w['lower']) <= ticket < int(w['upper']):
                    return {'round': str(round_index), 'draws': counter + 1, 'counter': counter,
                            'hash': d['hash'], 'value': d['value'], 'ticket': str(ticket),
                            'proposerId': validators[index]['id'], 'proposerIndex': index}, trace
            raise AssertionError('No interval for accepted ticket')
    return {'round': str(round_index), 'draws': 128, 'counter': 127, 'hash': trace[-1]['hash'],
            'value': trace[-1]['value'], 'ticket': None, 'proposerId': None, 'proposerIndex': None}, trace

def scenario(validators, rounds=16, seed=SEED):
    snap = snapshot(validators)
    results = [select(validators, seed, snap, r)[0] for r in range(rounds)]
    return {'validators': validators, 'seed': seed, 'snapshot': snap, 'rounds': results}

def validator(ident, stake, eligible=True):
    return {'id': ident, 'stake': str(stake), 'eligible': eligible}

main_validators = [validator('A', 10), validator('B', 30), validator('C', 60), validator('Zero', 0), validator('Excluded', 1000, False)]
main = scenario(main_validators)
all_results = [select(main_validators, SEED, main['snapshot'], r)[0] for r in range(1024)]
assert all(r['proposerId'] is not None for r in all_results)
main['simulation1024'] = {'proposers': ''.join(r['proposerId'] for r in all_results),
                         'tallies': {v['id']: sum(r['proposerId'] == v['id'] for r in all_results) for v in main_validators},
                         'totalDraws': sum(r['draws'] for r in all_results)}
main['alternativeSeedRounds'] = [select(main_validators, ALT_SEED, main['snapshot'], r)[0] for r in range(8)]
main['alternativeSeed'] = ALT_SEED
main['draws'] = [draw(SEED, main['snapshot']['hash'], r, c) for r, c in [(0, 0), (0, 1), (1, 0), (2**64-1, 2**32-1), (0x0102030405060708, 0x10203040)]]

large = scenario([validator('large_A', 2**200 + 3), validator('large_B', 2**199 + 7), validator('large_C', 2**198 + 11), validator('zero', 0), validator('ineligible', MAX, False)])
precision = scenario([validator('A', 2**53 + 1), validator('B', 1), validator('C', 2**53 + 3)], 4)
rejection = scenario([validator('R0', 2**254), validator('R1', 2**254 + 1)], 12)
trace_round = next(r for r in range(128) if select(rejection['validators'], SEED, rejection['snapshot'], r)[0]['draws'] >= 3)
rejection['traceResult'], rejection['trace'] = select(rejection['validators'], SEED, rejection['snapshot'], trace_round)
reordered = scenario(list(reversed(main_validators)), 4)
changed_stake = scenario([validator('A', 10), validator('B', 60), validator('C', 30), validator('Zero', 0), validator('Excluded', 1000, False)], 4)
max_total = scenario([validator('max', MAX)], 2)
max_total['lastRound'] = select(max_total['validators'], SEED, max_total['snapshot'], 2**64 - 1)[0]
max_validators = [validator(f'v{i:03}', i + 1) for i in range(128)]
max_count_all = scenario(max_validators, 1)
max_count = {'count': 128, 'seed': SEED, 'total': max_count_all['snapshot']['total'],
             'snapshotHash': max_count_all['snapshot']['hash'],
             'byteLength': len(bytes.fromhex(max_count_all['snapshot']['bytes'][2:])),
             'lastInterval': max_count_all['snapshot']['weights'][-1], 'round': max_count_all['rounds'][0]}

mapping = []
for total in [1, 2, 3, 10, 100, 2**53 + 1, 2**255, 2**255 + 1, MAX]:
    limit = N // total * total
    for value in sorted({0, total-1, limit-1, N-1} | ({limit} if limit < N else set())):
        mapping.append({'total': str(total), 'value': str(value), 'limit': str(limit),
                        'accepted': value < limit, 'ticket': str(value % total) if value < limit else None})

vectors = {'tools': {'python': sys.version, 'openssl': ssl.OPENSSL_VERSION, 'backend': hashlib.sha256.__module__,
                     'referenceScriptSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest()},
           'domains': {'validators': hx(VD), 'ticket': hx(TD), 'drawBytes': len(TD) + 32 + 32 + 8 + 4},
           'main': main, 'large': large, 'precision': precision, 'rejection': rejection,
           'reordered': reordered, 'changedStake': changed_stake, 'maxTotal': max_total, 'maxCount': max_count,
           'mapping': mapping}
reference = json.dumps(vectors, ensure_ascii=True, indent=2) + '\n'
(OUT / 'pos-reference.json').write_text(reference)
header = r'''/**
 * Independent P6-POS-01 golden literals, computed BEFORE the TypeScript model.
 * Python 3.14.4 / hashlib._hashlib / OpenSSL 3.5.5; synthetic PUBLIC seeds/stakes.
 * No model/viem imports, no TypeScript output as oracle, no runtime generation.
 * Complete generator/evidence: /tmp/trustlaunch-p6-pos01-20261112/generate_pos_vectors.py
 * Generator SHA-256 and exact tool versions are recorded in tools below.
 *
 * Reproduce any snapshot, draw, selected round and multi-round tally using stdlib:
 *
 * import hashlib, struct
 * VD = b'TrustLaunch:PoS:validators:v1\0'
 * TD = b'TrustLaunch:PoS:ticket:v1\0'
 * def snapshot(vs):
 *     raw = VD + struct.pack('>H', len(vs))
 *     for v in vs:
 *         ident = v['id'].encode('ascii')
 *         raw += bytes([len(ident)]) + ident + bytes([int(v['eligible'])])
 *         raw += int(v['stake']).to_bytes(32, 'big')
 *     return raw, hashlib.sha256(raw).digest()
 * def draw(seed, snapshot_hash, round_index, counter):
 *     raw = TD + bytes.fromhex(seed[2:]) + snapshot_hash
 *     raw += struct.pack('>QI', round_index, counter)
 *     digest = hashlib.sha256(raw).digest()
 *     return raw, digest, int.from_bytes(digest, 'big')
 * def select(vs, seed, r):
 *     _, sh = snapshot(vs)
 *     weights = [int(v['stake']) if v['eligible'] else 0 for v in vs]
 *     total = sum(weights); limit = (2**256 // total) * total
 *     for c in range(128):
 *         _, digest, x = draw(seed, sh, r, c)
 *         if x >= limit: continue
 *         ticket = x % total; upper = 0
 *         for i, w in enumerate(weights):
 *             upper += w
 *             if ticket < upper: return i, c + 1, digest, ticket
 *     return None  # sampling exhausted; NEVER fall back to x % total
 * # Use literal validators/seed/round below. Iterate range(1024), count selected
 * # IDs, and concatenate A/B/C for main.simulation1024.proposers (no delimiter).
 * # Mapping rows: limit=(2**256//T)*T; accept iff x<limit; ticket=x%T only then.
 * # maxCount input: [{'id':f'v{i:03}', 'stake':str(i+1), 'eligible':True}
 * #                  for i in range(128)]. Its huge raw encoding is omitted.
 * # Round/counter serialization probes deliberately include full uint64/uint32
 * # bounds; production selection draws ONLY counters 0..127 per round.
 *
 * This is the lab's weighted-selection convention, NOT Ethereum Beacon consensus.
 */
'''
FIXTURE.write_text(header + 'export const POS_VECTORS = ' + reference.rstrip() + ' as const;\n')
print(json.dumps({'domains': vectors['domains'], 'mapping_rows': len(mapping), 'main_1024': main['simulation1024']['tallies'],
                  'rejection_trace_round': trace_round, 'trace_draws': len(rejection['trace']),
                  'fixture_bytes': FIXTURE.stat().st_size, 'reference_sha256': hashlib.sha256(reference.encode()).hexdigest()}, indent=2))
