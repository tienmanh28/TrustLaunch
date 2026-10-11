# Guided UX — Beginner Mode Backlog

Preparation only, 2026-10-09. No UX redesign implemented. Current P3 are responsive overflow and unlabeled activity filters; these remain open and do not block D2-M execution.

| Role / area | Planned experience | Acceptance check |
|---|---|---|
| Creator create-project wizard | Step X/Y; draft details→funding/milestones→reviewer budget→review/simulation→wallet confirmation; preserve drafts through safe navigation | Plain-language labels and explicit next step; validation blocks incomplete inputs; no premature transaction |
| Creator money movement | Explain contributor escrow versus separate reviewer budget, stake slash compensation versus milestone release, token amount and approval spender | Show where money moves and when claims are available; registration/funding not double-counted |
| Creator next steps | Explain evidence, invitation, review window, retry opportunity and terminal close/refund | Derive action/deadline from verified current state; never use invented dates or automatically submit evidence |
| Contributor funding | Explain commitment to milestone escrow and success/failure conditions before approval/contribution | Exact token/amount/target and simulation; distinguish micro raw units from displayed token units |
| Contributor success / failure / refund | Explain release after successful milestone versus remaining pro-rata refund pool on failure; own claim and already-claimed status | Explain eligibility/rounding/receipt; no promise of refund before actual Refundable state |
| Reviewer invitation | Distinguish proposal invitation from accepted assignment; identify project, criteria, evidence and acceptBy | No automatic acceptance; show named account, snapshot and remaining time |
| Reviewer collateral | Explain100bond locks on acceptance; available versus locked/pending/total principal; consent and other active reviews | Show exact required stake, top-up amount, spender and balance effects |
| Reviewer slash | Explain10inactivity loss per accepted timeout,90release, Creator credit and distinction from timely rejection | No claim that the first timeout is penalty-free; explain two separate accepted attempts |
| Reviewer deadline | Explain timer starts at evidence inclusion, acceptance does not restart it, decisions allowed at equality and timeout strictly later | Chain-derived dates/timezone; wrong-network/stale state cleared; show practical signing buffer |
| Reviewer after accept | Explain decision obligation, review evidence/rationale, locked stake and next-step/status | No duplicate tasks after reload; late/terminal decision disabled; no signing without simulation |
| Advanced disclosure | Expand contract/full address, chainID, hashes/CID, block/receipt, raw amount/decimals, ABI method and calldata where useful | Collapsible but accessible; never expose keys/secrets or distract from beginner decision |
| Responsive overflow (P3) | Wrap long identifiers; inspect tablet home/explore/activity and mobile Creator D2-M layouts | No horizontal page overflow at320/375/768/1440px; buttons/text remain accessible |
| Unlabeled activity filters (P3) | Label search plus both filters, visible or accessible name; clarify demo/canonical scope | Keyboard/screen-reader accessible names; no filtering ambiguity or false canonical provenance |

Cross-cutting acceptance: plain-language status/next step, explicit money and wallet intent before signing, accessible focus/errors, preserved reload/account/chain/session isolation, honest global claim attribution, verified metadata fallback, responsive layouts and real read-only browser checks. Improvements require a separate implementation task and isolated reviewable diff. No P3 is closed by this document.
