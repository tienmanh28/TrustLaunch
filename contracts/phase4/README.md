# Phase 4 appeal contracts (trial, PARTIAL)

This is the source of the Phase 4 trial that runs on Sepolia. It is **not** v3, it is not audited, and Phase 4 stays **PARTIAL**: one of six live scenarios was completed ([status](../../PROJECT_STATUS.md)).

It is a separate Foundry project, so the main build in `contracts/` does not compile it.

| Path | Content |
|---|---|
| `src/` | The three contracts, byte for byte as deployed. Do not edit |
| `deps/` | Frozen copies, from tag v2.1.0, of the files they import. v3 will change the originals |
| `test/` | The original tests |
| `foundry.toml` | Settings for this folder |
| `foundry.original.toml` | Settings used for the deployment |

```bash
cd contracts/phase4 && forge test            # Forge 1.8.4
python3 contracts/phase4/verify_onchain.py   # from the repository root
```

The v3 design is in [docs/V3_SPEC.vi.md](../../docs/V3_SPEC.vi.md).

## Does it match Sepolia?

Yes, checked on 2026-12-26 through publicnode and Tenderly. All runtime bytes are equal, including the metadata hash, except the immutable values that the constructor writes into the code. The script prints those values.

| Contract | Address | Bytes |
|---|---|---|
| ChallengeCoordinator | `0x6FF9916902d9b1009c9a06073568c46F3cD26454` | 15,846 |
| ChallengeFactory | `0x93f06e534e60e2111f007514CC285D5B322Da4Ef` | 11,619 |
| ReviewerStaking | `0x584429e674BEd53f6ad5F20fe3691024D9f7D311` | 5,941 |
| ChallengeEscrow | `0x7E75C1282F75Aa91F20eB66C6078ea551033C2A0`, `0xD9E6566bac34a95782E1C7c01C42015F114ba89b`, `0x59c6e6C3325260d454947582168c043Ca89904d0` | 7,853 |

`forge build` in this folder gives a different metadata hash, because the compiler hashes file paths. The script rebuilds in the original folder layout.

## Sourcify (not submitted yet)

```bash
FORGE=/path/to/forge-1.8.4 python3 contracts/phase4/verify_onchain.py --layout /tmp/phase4-layout
```

This prints one `forge verify-contract` command per address. Run them in the folder that it names. Submitting publishes the source and needs no key.
