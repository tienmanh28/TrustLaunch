/**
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
export const POS_VECTORS = {
  "tools": {
    "python": "3.14.4 (main, Aug 20 2026, 10:41:58) [GCC 15.2.0]",
    "openssl": "OpenSSL 3.5.5 27 Jan 2026",
    "backend": "_hashlib",
    "referenceScriptSha256": "747c9cf983426a2413e87616fdc244f18f6134672107a579bbb56719cad91872"
  },
  "domains": {
    "validators": "0x54727573744c61756e63683a506f533a76616c696461746f72733a763100",
    "ticket": "0x54727573744c61756e63683a506f533a7469636b65743a763100",
    "drawBytes": 102
  },
  "main": {
    "validators": [
      {
        "id": "A",
        "stake": "10",
        "eligible": true
      },
      {
        "id": "B",
        "stake": "30",
        "eligible": true
      },
      {
        "id": "C",
        "stake": "60",
        "eligible": true
      },
      {
        "id": "Zero",
        "stake": "0",
        "eligible": true
      },
      {
        "id": "Excluded",
        "stake": "1000",
        "eligible": false
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000005014101000000000000000000000000000000000000000000000000000000000000000a014201000000000000000000000000000000000000000000000000000000000000001e014301000000000000000000000000000000000000000000000000000000000000003c045a65726f010000000000000000000000000000000000000000000000000000000000000000084578636c756465640000000000000000000000000000000000000000000000000000000000000003e8",
      "hash": "0xaa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717",
      "total": "100",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "weights": [
        {
          "id": "A",
          "weight": "10",
          "lower": "0",
          "upper": "10"
        },
        {
          "id": "B",
          "weight": "30",
          "lower": "10",
          "upper": "40"
        },
        {
          "id": "C",
          "weight": "60",
          "lower": "40",
          "upper": "100"
        },
        {
          "id": "Zero",
          "weight": "0",
          "lower": "100",
          "upper": "100"
        },
        {
          "id": "Excluded",
          "weight": "0",
          "lower": "100",
          "upper": "100"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0x4bcc36bb8fdddd3c82bce70e2d809010fdfe828570e1cba21368402b82288453",
        "value": "34284278195923450327383711471334898495435281149586287572097043625493995750483",
        "ticket": "83",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0xd1ec7b0a36fecdfaf06167774e35dc6373e0df81b906d07198a06206cc29bd64",
        "value": "94951210451382180069619264058988626153172937953127565545240663650706884509028",
        "ticket": "28",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0x7c02026eaa084b0b5747ca9e579eef19b68e1d58a1cc4ee9a1ee8b63864ad255",
        "value": "56090343705447917078960227456160668593576527819463218383339556598561580438101",
        "ticket": "1",
        "proposerId": "A",
        "proposerIndex": 0
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0xe2a36560c4fe7b6ee9a02d20db70a9458cdc1f874af561fb8201cb7774f9c409",
        "value": "102511399536658883367513514035062865762665730662684703644535553323875576693769",
        "ticket": "69",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "4",
        "draws": 1,
        "counter": 0,
        "hash": "0x8652d585a3fda07b27c5b3c6c929efb850b30ac0a0d25261b92401c71f0ad72b",
        "value": "60756276844384536266544280090414450149290559331550134504763034931696864253739",
        "ticket": "39",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "5",
        "draws": 1,
        "counter": 0,
        "hash": "0x8aabdd68e1448826034f35950231cf21aaf10441bc70f879da5351d0b349e496",
        "value": "62722832066068417399225898912532606124751087166078014670213494347784193172630",
        "ticket": "30",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "6",
        "draws": 1,
        "counter": 0,
        "hash": "0xd4e58e005cae2851d736dd62d46b1b2c39eb098482cd708383ec5e36dca69da4",
        "value": "96295911935228343679671897051682177353723196274393544520238779815145477938596",
        "ticket": "96",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "7",
        "draws": 1,
        "counter": 0,
        "hash": "0x0356363d9e20df9809e010b8a261cdf1daf5c96858dc6d8786750bd944e2d862",
        "value": "1509261748833079025733764248965001601516088772004106717587509780623254542434",
        "ticket": "34",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "8",
        "draws": 1,
        "counter": 0,
        "hash": "0x30a60a401a88afff3c3b3e19b66ec90b72c4da344e0a1d366e03245be878cb1d",
        "value": "22004384090444402598536174018052079663381025678440649039297999001964401707805",
        "ticket": "5",
        "proposerId": "A",
        "proposerIndex": 0
      },
      {
        "round": "9",
        "draws": 1,
        "counter": 0,
        "hash": "0xa92172659d3e3f5887ed0fcdfe20528baf8e8b7d93b363b88aae073d16d3116c",
        "value": "76499966902307490729871013120539088466140456677166791901564169316276414648684",
        "ticket": "84",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "10",
        "draws": 1,
        "counter": 0,
        "hash": "0xe94eddbc46d10afd6086ec718f1e65ff6c7017438e175b5e6ece1d2813753489",
        "value": "105528238152824252297382385000080225302039755289851765171942726581442147857545",
        "ticket": "45",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "11",
        "draws": 1,
        "counter": 0,
        "hash": "0x168b11661432328c4dcf431ee9aec32cc13f85a9299e14e71660598d641a9d4e",
        "value": "10196594492565407322916856317068914355413927615623630669438113135132241730894",
        "ticket": "94",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "12",
        "draws": 1,
        "counter": 0,
        "hash": "0xebccf64eadec0719a22349261f2c0c51bc7d62d7e1e0c44938970f826cebc886",
        "value": "106655656169075664824419589065818389816953647746978076111405648513744155428998",
        "ticket": "98",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "13",
        "draws": 1,
        "counter": 0,
        "hash": "0x2a91ba8c43db5412de01ad5fe3e41bb7669df0d97857fbcfb130aab461d589c9",
        "value": "19254619971249240502957028324535109357594228281224575903441028737475336833481",
        "ticket": "81",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "14",
        "draws": 1,
        "counter": 0,
        "hash": "0x1dacbfc4ee57c0407cbf2254336d9594747e66df6aef32c63c2007dea7702c07",
        "value": "13422293846858815204859661227716696372571390726393005915860253338181303282695",
        "ticket": "95",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "15",
        "draws": 1,
        "counter": 0,
        "hash": "0x72d467c93414910c874c509ceda56deaf164e7a32e202325594dad31fd4c9a6f",
        "value": "51938952620533085051990035839489255629301563872549714193218369749748942674543",
        "ticket": "43",
        "proposerId": "C",
        "proposerIndex": 2
      }
    ],
    "simulation1024": {
      "proposers": "CBACBBCBACCCCCCCBCBCABCCCCBBBCACBACCBCBABBCCCCBBBBCCCCABBACCBCCABBCABBBBBCCBBBACCCBCCCCCCCBCCCCCCBACCBCACBBBBCBCCCCCCBBBBCCCBCBCCCACCBBCCBBCCCBACCBBBBCACBBABCCCCCCCBCACBCCCBCCCBCBABCCCABCBCCBBBCBCCCCBCBCCCBACCCCCCCCCCABBBCCCCACCBCCCCCCBCCCBCCBBABCBCBBCBBBCCABBACCCCCCBACCCBCCBBCCBCCCBCBACCBCCCCCBBCCCBCCBCCCCBBBBCCCABAABACCCBCBCCCACCCCCBBCCCCCBAACCBCCABBCBBCCCCACCCBCCCAACCBCACCBBBBCACBBBBCCCCCCCAACCCCCCACACCCCBBACCCCCBCACCCBBBCCCABACCBCBCCACBCBCABCBCBBCCBBBCBBCCCBCBACBABBCBBBBCBBBBACACACCCBBCCCACCBBCCCBCBBCCBCBCCCCBCBCBBCCBBBBCACCCBBCCBCCCBBBBBBCCBCCCBCCBBBCCCBCCCCCCCBCCBCBBBBABCBBCCCCCCCCCBCACCCACCCBCCCBBCCCCABCCBCCBCCCCBCCCCBCBACCCCCCBBBBCCCCBBBBCCCCCBCCBCCCBABCBABBBBCBCCCBBBBCBCBCCCCCCBBBBCCBACACBCBCCBCBCCCBCCCBCABCCACCBACABBCCCCCCBACBACBBCBCABACBBCCCBBCBCBBCACCBCCCBCBCCCCCCCCCBBBCBBCBCCABCCBBCABCBACCBCBBCBBCCCCBCBCACCABCCCCBACCCBCCCCCCCABBBCCBBCAACAABBACCBACCABCCCACACABCCBBBBACBCCBCCCCACCABCACCACAACBCCBBCCBBACBBBCCBBCCCCCCCCCBCBCBBCBCBCACBBBCCBCCBCCBBBBCCCCCBCCACCCCCBCACBCCCBBCCBBCBCBBCBCBBBCACBCABCCABCCCCB",
      "tallies": {
        "A": 107,
        "B": 349,
        "C": 568,
        "Zero": 0,
        "Excluded": 0
      },
      "totalDraws": 1024
    },
    "alternativeSeedRounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0x3293e63ff0cb3e513c61e7d701881077df754d3b387348d393d15b3b5f477b0e",
        "value": "22876958073180703272098703652886930333305524349689333306396169608912433543950",
        "ticket": "50",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0x0952ad9083b0bf9113247bd5450966f1c6ae843d3984cf4efc4197cc7ca979ee",
        "value": "4216894994780160092531807193928083103981515414006356834670414378832535058926",
        "ticket": "26",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0x52d57e06666a2b26b1fcf9f71097fe0dd1a2c73a7e6512156109865d5b002533",
        "value": "37466861801210544284946750834621630226928443907757800207311544599302276916531",
        "ticket": "31",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0xefb7c23e787fc46b28a11406b970b1527b90354c6bd2c2965e0749841ee41c71",
        "value": "108427444447253117288677243859390530504727881730633215185257571274539881733233",
        "ticket": "33",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "4",
        "draws": 1,
        "counter": 0,
        "hash": "0xfec36c3ca29f4425393315df9dbe46a572219512c48c902df200f2954f7337c6",
        "value": "115232745741109810562922595287145162370836774476400238690507995819252724742086",
        "ticket": "86",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "5",
        "draws": 1,
        "counter": 0,
        "hash": "0xfcbd1053d13b9b3a190d5478090cf47ac1522fb45bf5f538469e6ec400375169",
        "value": "114316884625878156121924609086466850980055000422664224097727297811650006438249",
        "ticket": "49",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "6",
        "draws": 1,
        "counter": 0,
        "hash": "0xdc17165d0e6c885c8d9a7494052d81028310a0b56507649923126453e97f0c5f",
        "value": "99549618518022197550071511435039475333803690688121593963710239263976339737695",
        "ticket": "95",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "7",
        "draws": 1,
        "counter": 0,
        "hash": "0x9bfc13097b79723247152484107d6a70598db40e5602f45b1525583de2d98e9c",
        "value": "70553868379553923968614527949907779128133306285586650206970219023237608214172",
        "ticket": "72",
        "proposerId": "C",
        "proposerIndex": 2
      }
    ],
    "alternativeSeed": "0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
    "draws": [
      {
        "round": "0",
        "counter": 0,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1faa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717000000000000000000000000",
        "hash": "0x4bcc36bb8fdddd3c82bce70e2d809010fdfe828570e1cba21368402b82288453",
        "value": "34284278195923450327383711471334898495435281149586287572097043625493995750483"
      },
      {
        "round": "0",
        "counter": 1,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1faa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717000000000000000000000001",
        "hash": "0xa27ae0048a495ce7be6fbbd42ad9442bb81f7860402067d1fc02ea52b4bcf5c2",
        "value": "73491782925976861560990685693029196928711444201754535125374536340171843761602"
      },
      {
        "round": "1",
        "counter": 0,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1faa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717000000000000000100000000",
        "hash": "0xd1ec7b0a36fecdfaf06167774e35dc6373e0df81b906d07198a06206cc29bd64",
        "value": "94951210451382180069619264058988626153172937953127565545240663650706884509028"
      },
      {
        "round": "18446744073709551615",
        "counter": 4294967295,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1faa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717ffffffffffffffffffffffff",
        "hash": "0x9937a50d6dda665fd8e07a88100afdf6a428bff159258cab4c8c02db8b7649f1",
        "value": "69302181571997979974798645666420836586646497916165272697654591454204772370929"
      },
      {
        "round": "72623859790382856",
        "counter": 270544960,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1faa16228c91f6fc6f966fc789c8102a473b7f7736ee3a9fce4299a4e89708f717010203040506070810203040",
        "hash": "0xd18dbdf5aea5878537a96554d6508e84abaea6be4955744ce1a16ea3b1a8d2be",
        "value": "94783821843675337815132346267111270519672724532373832026676642280296269009598"
      }
    ]
  },
  "large": {
    "validators": [
      {
        "id": "large_A",
        "stake": "1606938044258990275541962092341162602522202993782792835301379",
        "eligible": true
      },
      {
        "id": "large_B",
        "stake": "803469022129495137770981046170581301261101496891396417650695",
        "eligible": true
      },
      {
        "id": "large_C",
        "stake": "401734511064747568885490523085290650630550748445698208825355",
        "eligible": true
      },
      {
        "id": "zero",
        "stake": "0",
        "eligible": true
      },
      {
        "id": "ineligible",
        "stake": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
        "eligible": false
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000005076c617267655f41010000000000000100000000000000000000000000000000000000000000000003076c617267655f42010000000000000080000000000000000000000000000000000000000000000007076c617267655f4301000000000000004000000000000000000000000000000000000000000000000b047a65726f0100000000000000000000000000000000000000000000000000000000000000000a696e656c696769626c6500ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
      "hash": "0xbb9a273498911caa1fd6dc8681e01f32a311657cf506c594331f9a406ced616f",
      "total": "2812141577453232982198433661597034554413855239119887461777429",
      "limit": "115792089237316194620101962879192770082288938495059262778356951807645167124474",
      "weights": [
        {
          "id": "large_A",
          "weight": "1606938044258990275541962092341162602522202993782792835301379",
          "lower": "0",
          "upper": "1606938044258990275541962092341162602522202993782792835301379"
        },
        {
          "id": "large_B",
          "weight": "803469022129495137770981046170581301261101496891396417650695",
          "lower": "1606938044258990275541962092341162602522202993782792835301379",
          "upper": "2410407066388485413312943138511743903783304490674189252952074"
        },
        {
          "id": "large_C",
          "weight": "401734511064747568885490523085290650630550748445698208825355",
          "lower": "2410407066388485413312943138511743903783304490674189252952074",
          "upper": "2812141577453232982198433661597034554413855239119887461777429"
        },
        {
          "id": "zero",
          "weight": "0",
          "lower": "2812141577453232982198433661597034554413855239119887461777429",
          "upper": "2812141577453232982198433661597034554413855239119887461777429"
        },
        {
          "id": "ineligible",
          "weight": "0",
          "lower": "2812141577453232982198433661597034554413855239119887461777429",
          "upper": "2812141577453232982198433661597034554413855239119887461777429"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0x5fe1ec8232ae9418038a14120992b82012dc91ef04f5802d8f0a7fae096d3672",
        "value": "43368893527253784681498153911652751175712591007435642844816787241275071739506",
        "ticket": "1757675270977522210302115892210263293832197595911699162793870",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0xb25b8a203e582494835e0403fc8bf9b77b60f6b60b71cec8239b72498072e02a",
        "value": "80673423440996022516780297848512852039268014120648356381938134207835413864490",
        "ticket": "932232172404590211961921154267042882435234422565718345563770",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0x480627bfe807385546ee3de7493aa28ced0475533970256ca87379f886c8921d",
        "value": "32577400522276610350520669529165177244754071503219348174412503175067079315997",
        "ticket": "1740496394739885257913098201644081015201833430455740917103494",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0xdadc84075cfc133d98b94bbbbf84b1eb0c59d776d8d3c99b6718c5d0ba8739b5",
        "value": "98993818574433148781456733228636871190059194521141036041260359066083758913973",
        "ticket": "2395320538152628093933553856574361063701324405339723162937568",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "4",
        "draws": 1,
        "counter": 0,
        "hash": "0x6ce71ec83646d94df537308cf31217610358c783ed46a9e4210e2a3fdf167b64",
        "value": "49258141769052323146254648650926255667681888249940812162417299250156412500836",
        "ticket": "1292818524392815604359831807587486402523007127396877920315710",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "5",
        "draws": 1,
        "counter": 0,
        "hash": "0x6b9c7d5329b1e5eaaa5aa85c4fabe06d62bb26b9d55d707318bd58631609893d",
        "value": "48673967900874840702240532413295351023255789384280453269700287563508616890685",
        "ticket": "1071284366165483730382261040996199580653665881028919425315454",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "6",
        "draws": 1,
        "counter": 0,
        "hash": "0x34d71e2d46d2aab82439b712691540e4c135b4c878518fab3bf9d2728d33a13a",
        "value": "23900348518303732306366534263043246350709117029877429051257819018941542146362",
        "ticket": "754140453688640431521476376263132937562780364678878548050239",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "7",
        "draws": 1,
        "counter": 0,
        "hash": "0x18fbb5c9d50fc05dd7103ac8ab36fcf4d49252d18f44609702fa8b2b3e689801",
        "value": "11300241636733814865650245492314530480473247466427164464052027024454455957505",
        "ticket": "2195981844799725212393387799583742167135657818727499027962637",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "8",
        "draws": 1,
        "counter": 0,
        "hash": "0x6f88ee43d45a8781ebdb31bdbe297e87c7a5a8e33235b9c67582d14749cecb2b",
        "value": "50448661837862839669975713377030493296448447321322035028537829439135269440299",
        "ticket": "1618998323871134282000722096675767398655835036615293582085341",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "9",
        "draws": 1,
        "counter": 0,
        "hash": "0xa6e7dd8b7afa0b78730899c6273100113b5f0e9109b98d07c3394b885061f357",
        "value": "75493603583112216749429369680739614311883325184385664964348939045069471740759",
        "ticket": "2363010868082052834196830214830842521499619213191352667749087",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "10",
        "draws": 1,
        "counter": 0,
        "hash": "0xc5eb24442db5b7cf6ac4ccc9383adaf2af970046ed538517a0ec1f87befc672e",
        "value": "89521090532085064231480766881015193940353347038804194799529546131792994264878",
        "ticket": "1301978021352271425828332258391101380527614049909296009306778",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "11",
        "draws": 1,
        "counter": 0,
        "hash": "0x482608e45ce4936f01af6ac18628a387558551af4c263dd678c3dad8d50ce135",
        "value": "32633726657078134512226367661727636824337307958363325372782816311328948150581",
        "ticket": "1902003147362940503978064813537776953920554066064362217548378",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "12",
        "draws": 1,
        "counter": 0,
        "hash": "0xa3a20fdd52828e321e6ca524b80909cc412d03ae3c2a689f987929c8ebf95938",
        "value": "74013333036599250179730542492431951998745017455559836416192970566330777950520",
        "ticket": "2725008157149829798569843488100089667215214743378293321054882",
        "proposerId": "large_C",
        "proposerIndex": 2
      },
      {
        "round": "13",
        "draws": 1,
        "counter": 0,
        "hash": "0x98951e3445b679572f18d74e533a396c4b25c41044f55667301c4dae5d99af57",
        "value": "69015021658957714275854659060983593360558824857397836180520173829404017405783",
        "ticket": "1752466200118448771449115884496355179614190955788589262512564",
        "proposerId": "large_B",
        "proposerIndex": 1
      },
      {
        "round": "14",
        "draws": 1,
        "counter": 0,
        "hash": "0x1955494b8f58c9f3d6ce6d8fcf1a5a330101909cfa8b201b2af7242f83494e2d",
        "value": "11458509079663321458816550220192623908031745771027335765905959798745068031533",
        "ticket": "325399225108652941711926919883781469007949337723736184399032",
        "proposerId": "large_A",
        "proposerIndex": 0
      },
      {
        "round": "15",
        "draws": 1,
        "counter": 0,
        "hash": "0x6a9ed0a9fc104fbdcc02ab21022767846c83f36fb1a9fcc33a6ab10a831cd69a",
        "value": "48225763932077748735558175067846912359137952046497000018303366350573496227482",
        "ticket": "789640037957601491507019916506312492456583495807473208267491",
        "proposerId": "large_A",
        "proposerIndex": 0
      }
    ]
  },
  "precision": {
    "validators": [
      {
        "id": "A",
        "stake": "9007199254740993",
        "eligible": true
      },
      {
        "id": "B",
        "stake": "1",
        "eligible": true
      },
      {
        "id": "C",
        "stake": "9007199254740995",
        "eligible": true
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000003014101000000000000000000000000000000000000000000000000002000000000000101420100000000000000000000000000000000000000000000000000000000000000010143010000000000000000000000000000000000000000000000000020000000000003",
      "hash": "0xb93c4e04a61b536d3eb067f28f3db8c44300f9b257af5a1c3f0580e98451ee2e",
      "total": "18014398509481989",
      "limit": "115792089237316195423570985008687907853269984665640564039457583320718362279936",
      "weights": [
        {
          "id": "A",
          "weight": "9007199254740993",
          "lower": "0",
          "upper": "9007199254740993"
        },
        {
          "id": "B",
          "weight": "1",
          "lower": "9007199254740993",
          "upper": "9007199254740994"
        },
        {
          "id": "C",
          "weight": "9007199254740995",
          "lower": "9007199254740994",
          "upper": "18014398509481989"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0x688329f2291dc87f9de90a42911618436143b820455e7c17b9db3ffd338eb815",
        "value": "47272282718383040656695384961069185710360225121027293112257878988803013523477",
        "ticket": "7233325917441315",
        "proposerId": "A",
        "proposerIndex": 0
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0x213e6e9ac671a37359e25f938a74575ecd4c0a56517039cceae5d76ab29605c1",
        "value": "15036631886092566257059524664008011198698929385487221952067156887512083203521",
        "ticket": "154116938038768",
        "proposerId": "A",
        "proposerIndex": 0
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0xa20015be62df29599f6aa7658eddc9a836b748e03336f7636b5e1939cfdc08c4",
        "value": "73274831539964712186559625738144627517908574002133011401682979383734133590212",
        "ticket": "8883049377735426",
        "proposerId": "A",
        "proposerIndex": 0
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0x94782a8a93c4932af9e6fd315805e866978966d0b3105399a63c99fa6e24ab4a",
        "value": "67154616847477809957514346419365583080016697498054465929763480521854889012042",
        "ticket": "4583531759229820",
        "proposerId": "A",
        "proposerIndex": 0
      }
    ]
  },
  "rejection": {
    "validators": [
      {
        "id": "R0",
        "stake": "28948022309329048855892746252171976963317496166410141009864396001978282409984",
        "eligible": true
      },
      {
        "id": "R1",
        "stake": "28948022309329048855892746252171976963317496166410141009864396001978282409985",
        "eligible": true
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000002025230014000000000000000000000000000000000000000000000000000000000000000025231014000000000000000000000000000000000000000000000000000000000000001",
      "hash": "0x5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3",
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "limit": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "weights": [
        {
          "id": "R0",
          "weight": "28948022309329048855892746252171976963317496166410141009864396001978282409984",
          "lower": "0",
          "upper": "28948022309329048855892746252171976963317496166410141009864396001978282409984"
        },
        {
          "id": "R1",
          "weight": "28948022309329048855892746252171976963317496166410141009864396001978282409985",
          "lower": "28948022309329048855892746252171976963317496166410141009864396001978282409984",
          "upper": "57896044618658097711785492504343953926634992332820282019728792003956564819969"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 5,
        "counter": 4,
        "hash": "0x456765798f335099af943aec539e27f8ef434dc0e577c8c1269cef594b608432",
        "value": "31392272153532894367331207212919871827828326928536053127400880719389010199602",
        "ticket": "31392272153532894367331207212919871827828326928536053127400880719389010199602",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "1",
        "draws": 5,
        "counter": 4,
        "hash": "0x2393c747bf1592fa42629c8e74d33a7f713205e9494b959bbf128a06562ca08b",
        "value": "16092051600739493570882230328386256825444405311587335346961305309007261245579",
        "ticket": "16092051600739493570882230328386256825444405311587335346961305309007261245579",
        "proposerId": "R0",
        "proposerIndex": 0
      },
      {
        "round": "2",
        "draws": 3,
        "counter": 2,
        "hash": "0x6cb2a63111aaae748d3dd64e7205053fe60ea56df625cf1d6493ffdb1053c9c3",
        "value": "49165433437314799519833258924645194061469050209079782685017360958434357529027",
        "ticket": "49165433437314799519833258924645194061469050209079782685017360958434357529027",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0x4b6fa7a6c4cd479c168dda2c9dba20ff7e8574dbef5655d9d9728fd0c0157e87",
        "value": "34120740755652096907723724242912726495406775036804663542935075634234296467079",
        "ticket": "34120740755652096907723724242912726495406775036804663542935075634234296467079",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "4",
        "draws": 3,
        "counter": 2,
        "hash": "0x61e9587e05c8948e7be458b3ecaad0d9d1a4c8d497d46027e0628e7382e298f8",
        "value": "44286632429911076259024925707298039418914133793851910322131511254795298183416",
        "ticket": "44286632429911076259024925707298039418914133793851910322131511254795298183416",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "5",
        "draws": 1,
        "counter": 0,
        "hash": "0x63ff44ce6578c202aaab47261ebd94f6f89fe1b9be03ff69530a0718ef2d13bc",
        "value": "45229992894448674002335670776177442157887030174697444517872904760913191310268",
        "ticket": "45229992894448674002335670776177442157887030174697444517872904760913191310268",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "6",
        "draws": 1,
        "counter": 0,
        "hash": "0x051e46c9921e8afb768f9a0850c719c77e6d05cc1ddba29bb3f4dfa4b0a2dc55",
        "value": "2315058211441398112196846403325715596766202830652928909772511711072650189909",
        "ticket": "2315058211441398112196846403325715596766202830652928909772511711072650189909",
        "proposerId": "R0",
        "proposerIndex": 0
      },
      {
        "round": "7",
        "draws": 5,
        "counter": 4,
        "hash": "0x405e0183f87d65d4ad3dc580e15000667a26f7c58a4584957aa7d0f851dfd581",
        "value": "29114116393086611157125548994447237333848575010516178989551085747355206538625",
        "ticket": "29114116393086611157125548994447237333848575010516178989551085747355206538625",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "8",
        "draws": 2,
        "counter": 1,
        "hash": "0x261c67af0265f52e5a1dee7df4fb756e71686482af85430589ab562bd5c204a2",
        "value": "17238075562094871263033378827667204554908520787140497184256368310510573192354",
        "ticket": "17238075562094871263033378827667204554908520787140497184256368310510573192354",
        "proposerId": "R0",
        "proposerIndex": 0
      },
      {
        "round": "9",
        "draws": 3,
        "counter": 2,
        "hash": "0x520273732cd2fcc8298130aca1217272e7a382e2c69a53d66798bb66eded7b8a",
        "value": "37093984083901684279931950020371395499886497845207111018648548782702787918730",
        "ticket": "37093984083901684279931950020371395499886497845207111018648548782702787918730",
        "proposerId": "R1",
        "proposerIndex": 1
      },
      {
        "round": "10",
        "draws": 1,
        "counter": 0,
        "hash": "0x141ff62fb4c76190b4f79390b919e78ab48ccf36d35793cc1c9233f759b69c05",
        "value": "9102728346430494649852611617928284640661821321954584933423328041275441454085",
        "ticket": "9102728346430494649852611617928284640661821321954584933423328041275441454085",
        "proposerId": "R0",
        "proposerIndex": 0
      },
      {
        "round": "11",
        "draws": 1,
        "counter": 0,
        "hash": "0x1702f90960fc3bba819087dd0fd3ec103b3d0dcfbe6ee9093931a9b54caba622",
        "value": "10408447999238297323339625740387202078425210183247623854612996082622228309538",
        "ticket": "10408447999238297323339625740387202078425210183247623854612996082622228309538",
        "proposerId": "R0",
        "proposerIndex": 0
      }
    ],
    "traceResult": {
      "round": "0",
      "draws": 5,
      "counter": 4,
      "hash": "0x456765798f335099af943aec539e27f8ef434dc0e577c8c1269cef594b608432",
      "value": "31392272153532894367331207212919871827828326928536053127400880719389010199602",
      "ticket": "31392272153532894367331207212919871827828326928536053127400880719389010199602",
      "proposerId": "R1",
      "proposerIndex": 1
    },
    "trace": [
      {
        "round": "0",
        "counter": 0,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3000000000000000000000000",
        "hash": "0xd43d45fc338b097ead57d2897334dc67e7ce34e208aa7fab5b59fc91cd0b1e4b",
        "value": "95998584590436567866182769156131950107820176602651099946843514022266619502155",
        "accepted": false,
        "ticket": null
      },
      {
        "round": "0",
        "counter": 1,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3000000000000000000000001",
        "hash": "0x85f22ddeb80efb1b5aacbf96c30c199f62456a4751a7f566a82b0b63f6b4ee1e",
        "value": "60585502434328188790343082303963844668237193647438356293875189388491808370206",
        "accepted": false,
        "ticket": null
      },
      {
        "round": "0",
        "counter": 2,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3000000000000000000000002",
        "hash": "0xf3a174f49e754de0c019a39d6270d59cd36a2ef08f327cf97ecdc97ea5b697be",
        "value": "110197291780653864978880293639519269850666082533401397906262306149005985748926",
        "accepted": false,
        "ticket": null
      },
      {
        "round": "0",
        "counter": 3,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3000000000000000000000003",
        "hash": "0xecc07366a86b5c4cd45ab0e93d12ada4794be3822d25c0ecbf2ba23e2090217e",
        "value": "107085863370569388979377973673688251818192912017413072361951774336074149536126",
        "accepted": false,
        "ticket": null
      },
      {
        "round": "0",
        "counter": 4,
        "bytes": "0x54727573744c61756e63683a506f533a7469636b65743a763100000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f5f00baff08f483d9ad8e3509d950f5c0c6f170f8e65f37deae29d658dc682df3000000000000000000000004",
        "hash": "0x456765798f335099af943aec539e27f8ef434dc0e577c8c1269cef594b608432",
        "value": "31392272153532894367331207212919871827828326928536053127400880719389010199602",
        "accepted": true,
        "ticket": "31392272153532894367331207212919871827828326928536053127400880719389010199602"
      }
    ]
  },
  "reordered": {
    "validators": [
      {
        "id": "Excluded",
        "stake": "1000",
        "eligible": false
      },
      {
        "id": "Zero",
        "stake": "0",
        "eligible": true
      },
      {
        "id": "C",
        "stake": "60",
        "eligible": true
      },
      {
        "id": "B",
        "stake": "30",
        "eligible": true
      },
      {
        "id": "A",
        "stake": "10",
        "eligible": true
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000005084578636c756465640000000000000000000000000000000000000000000000000000000000000003e8045a65726f010000000000000000000000000000000000000000000000000000000000000000014301000000000000000000000000000000000000000000000000000000000000003c014201000000000000000000000000000000000000000000000000000000000000001e014101000000000000000000000000000000000000000000000000000000000000000a",
      "hash": "0xea6e2b76604e6dbcab40f847a50122d5507e2e4bc56e27874182805dc7857580",
      "total": "100",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "weights": [
        {
          "id": "Excluded",
          "weight": "0",
          "lower": "0",
          "upper": "0"
        },
        {
          "id": "Zero",
          "weight": "0",
          "lower": "0",
          "upper": "0"
        },
        {
          "id": "C",
          "weight": "60",
          "lower": "0",
          "upper": "60"
        },
        {
          "id": "B",
          "weight": "30",
          "lower": "60",
          "upper": "90"
        },
        {
          "id": "A",
          "weight": "10",
          "lower": "90",
          "upper": "100"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0xc4790558f681ca0a7e81bd1c4cab31d8e585ab0e5caf0bb42430cb0d012b3740",
        "value": "88867143724325653226922925502131842013813334711874948201030715055050163173184",
        "ticket": "84",
        "proposerId": "B",
        "proposerIndex": 3
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0x42fc6d7fbe97e37b14b7bffaec96f14530f669a3f50a61e27cd689886703b170",
        "value": "30298649201156580144870769417025422534759732872553608438741013639546781544816",
        "ticket": "16",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0x498e0c3ec2529f84edb5b472ce8d5a89a2284dc361eecfbe324d424db837cef3",
        "value": "33269814742714405540838880579725719782862528940040450118270639380040206765811",
        "ticket": "11",
        "proposerId": "C",
        "proposerIndex": 2
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0xe6dba13c77f23824d3c6b91b697766ce5f2ca0ac8a576a1f0a69af3049fd9974",
        "value": "104420007492728174757826581667160683102260765685414432465678257267628190833012",
        "ticket": "12",
        "proposerId": "C",
        "proposerIndex": 2
      }
    ]
  },
  "changedStake": {
    "validators": [
      {
        "id": "A",
        "stake": "10",
        "eligible": true
      },
      {
        "id": "B",
        "stake": "60",
        "eligible": true
      },
      {
        "id": "C",
        "stake": "30",
        "eligible": true
      },
      {
        "id": "Zero",
        "stake": "0",
        "eligible": true
      },
      {
        "id": "Excluded",
        "stake": "1000",
        "eligible": false
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000005014101000000000000000000000000000000000000000000000000000000000000000a014201000000000000000000000000000000000000000000000000000000000000003c014301000000000000000000000000000000000000000000000000000000000000001e045a65726f010000000000000000000000000000000000000000000000000000000000000000084578636c756465640000000000000000000000000000000000000000000000000000000000000003e8",
      "hash": "0x143922ee87c9904bc149b0f43f31322810737471047e5a864526ffed5c0694da",
      "total": "100",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "weights": [
        {
          "id": "A",
          "weight": "10",
          "lower": "0",
          "upper": "10"
        },
        {
          "id": "B",
          "weight": "60",
          "lower": "10",
          "upper": "70"
        },
        {
          "id": "C",
          "weight": "30",
          "lower": "70",
          "upper": "100"
        },
        {
          "id": "Zero",
          "weight": "0",
          "lower": "100",
          "upper": "100"
        },
        {
          "id": "Excluded",
          "weight": "0",
          "lower": "100",
          "upper": "100"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0xf28f063310efeb38395d1b74a47c1602ca707e0b78d48ff63922994929ddbfbb",
        "value": "109712411274632829260901721373712313803591328498309420373650940619570808733627",
        "ticket": "27",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0xa6428330cdd40c1ca31f298c6ebf40b60aeddcacd137c527fec50c2295849475",
        "value": "75201450215622714419418532341524891788701938992234534359484441605071404569717",
        "ticket": "17",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "2",
        "draws": 1,
        "counter": 0,
        "hash": "0x897b04e5dbde22c58492192504e99e51238465666019e2247508fa347a355177",
        "value": "62184216248843183673514339767279292786636189086942255051639213635889865773431",
        "ticket": "31",
        "proposerId": "B",
        "proposerIndex": 1
      },
      {
        "round": "3",
        "draws": 1,
        "counter": 0,
        "hash": "0x808849c9b6d65b73c7d253951efb2c54eb3557e56ed781c1aa84da6a7168634a",
        "value": "58136845085155572324666333147570963565567510911407961906189740469601851433802",
        "ticket": "2",
        "proposerId": "A",
        "proposerIndex": 0
      }
    ]
  },
  "maxTotal": {
    "validators": [
      {
        "id": "max",
        "stake": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
        "eligible": true
      }
    ],
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "snapshot": {
      "bytes": "0x54727573744c61756e63683a506f533a76616c696461746f72733a7631000001036d617801ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
      "hash": "0x2d83208e621e0d05ed06baf4793444ed59fd85ecddb517cd610032188c388f67",
      "total": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "weights": [
        {
          "id": "max",
          "weight": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
          "lower": "0",
          "upper": "115792089237316195423570985008687907853269984665640564039457584007913129639935"
        }
      ]
    },
    "rounds": [
      {
        "round": "0",
        "draws": 1,
        "counter": 0,
        "hash": "0x3e4c6e6cfb469a6fe11a71a6325e33c6373dfb39c0989acb93a784f5d31216c6",
        "value": "28178439119320490011777744441956973302107632443051608993786213134401979684550",
        "ticket": "28178439119320490011777744441956973302107632443051608993786213134401979684550",
        "proposerId": "max",
        "proposerIndex": 0
      },
      {
        "round": "1",
        "draws": 1,
        "counter": 0,
        "hash": "0xe671b43608e4c369bd281ac1221e9a89852e696d6609f8ef217883e16c6b56fb",
        "value": "104232852663587375192491943350542519797920620089139721004655596287300595308283",
        "ticket": "104232852663587375192491943350542519797920620089139721004655596287300595308283",
        "proposerId": "max",
        "proposerIndex": 0
      }
    ],
    "lastRound": {
      "round": "18446744073709551615",
      "draws": 1,
      "counter": 0,
      "hash": "0x78299c9bbcd76915b01fa9662c1418dc50e8663fdfacb3ff26e719eb88348877",
      "value": "54351063430757038666888912009648835865267214423175969990915161752336220850295",
      "ticket": "54351063430757038666888912009648835865267214423175969990915161752336220850295",
      "proposerId": "max",
      "proposerIndex": 0
    }
  },
  "maxCount": {
    "count": 128,
    "seed": "0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
    "total": "8256",
    "snapshotHash": "0xe8cad7150882fd3aa5782f564797ac7653f447503b3ff5bab884f66670663138",
    "byteLength": 4896,
    "lastInterval": {
      "id": "v127",
      "weight": "128",
      "lower": "8128",
      "upper": "8256"
    },
    "round": {
      "round": "0",
      "draws": 1,
      "counter": 0,
      "hash": "0x255913d6186480367a1bd8e0072212571c0bd90116cbbbd515db51e58e52989f",
      "value": "16892961691524147010100444741752646936853108216119081432348858641720896821407",
      "ticket": "1951",
      "proposerId": "v061",
      "proposerIndex": 61
    }
  },
  "mapping": [
    {
      "total": "1",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "1",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "2",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "2",
      "value": "1",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "1"
    },
    {
      "total": "2",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "1"
    },
    {
      "total": "3",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "3",
      "value": "2",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": true,
      "ticket": "2"
    },
    {
      "total": "3",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639934",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": true,
      "ticket": "2"
    },
    {
      "total": "3",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "10",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "10",
      "value": "9",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "accepted": true,
      "ticket": "9"
    },
    {
      "total": "10",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639929",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "accepted": true,
      "ticket": "9"
    },
    {
      "total": "10",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "10",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639930",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "100",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "100",
      "value": "99",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "accepted": true,
      "ticket": "99"
    },
    {
      "total": "100",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639899",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "accepted": true,
      "ticket": "99"
    },
    {
      "total": "100",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "100",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639900",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "9007199254740993",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "9007199254740993",
      "value": "9007199254740992",
      "limit": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "accepted": true,
      "ticket": "9007199254740992"
    },
    {
      "total": "9007199254740993",
      "value": "115792089237316195423570985008687907853269984665640564039457583990320943595519",
      "limit": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "accepted": true,
      "ticket": "9007199254740992"
    },
    {
      "total": "9007199254740993",
      "value": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "limit": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "9007199254740993",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457583990320943595520",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819968",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819968",
      "value": "57896044618658097711785492504343953926634992332820282019728792003956564819967",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "57896044618658097711785492504343953926634992332820282019728792003956564819967"
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819968",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639936",
      "accepted": true,
      "ticket": "57896044618658097711785492504343953926634992332820282019728792003956564819967"
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "value": "0",
      "limit": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "value": "57896044618658097711785492504343953926634992332820282019728792003956564819968",
      "limit": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "accepted": true,
      "ticket": "57896044618658097711785492504343953926634992332820282019728792003956564819968"
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "value": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "limit": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "57896044618658097711785492504343953926634992332820282019728792003956564819969",
      "accepted": false,
      "ticket": null
    },
    {
      "total": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "value": "0",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": true,
      "ticket": "0"
    },
    {
      "total": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639934",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": true,
      "ticket": "115792089237316195423570985008687907853269984665640564039457584007913129639934"
    },
    {
      "total": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "value": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "limit": "115792089237316195423570985008687907853269984665640564039457584007913129639935",
      "accepted": false,
      "ticket": null
    }
  ]
} as const;
