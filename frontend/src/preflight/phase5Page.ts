// Local Owner interface only; this page is never imported by the Portfolio build.
export const ownerStyle=`
body{font:16px/1.5 system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#172234;background:#f5f7fb}
section,details{background:white;border:1px solid #cbd5e1;border-radius:12px;padding:20px;margin:16px 0}
h1{font-size:28px;margin-bottom:8px}h2{font-size:21px;margin-top:0}label{display:block;margin:10px 0}
button,select,input{font:inherit;padding:10px;max-width:100%;box-sizing:border-box}button{cursor:pointer;margin:4px 6px 4px 0;border:1px solid #64748b;border-radius:6px;background:#fff;color:#172234}
#connect-wallet{background:#1948b5;color:white;font-weight:700;min-height:48px}button:disabled{cursor:default;opacity:.55}select{width:100%}input[readonly]{width:100%;font-family:monospace}
input[type=checkbox]{width:20px;height:20px;vertical-align:middle}fieldset{margin:16px 0;border:1px solid #cbd5e1}legend{font-weight:700}
#wallet-status,#roles-status,#network-status{padding:12px;background:#eef3ff;overflow-wrap:anywhere}#roles-status[data-state=error],#network-status[data-state=error]{background:#fff0ee;color:#8c2016}#roles-status[data-state=success],#network-status[data-state=success]{background:#eaf8ee;color:#155b2b}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#102035;color:#eff6ff;padding:16px;border-radius:8px}small{display:block}
`;
export const ownerPage=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Phase 5 Sepolia — Owner readiness</title><style>${ownerStyle}</style></head><body><main>
<h1>Sepolia sandbox · signing disabled</h1><p>Local Owner wallet selection only. No signing, approvals, funding or deployment.</p>
<p>PROD-REPUTATION-001 OPEN. Review wallet warnings. Never enter private keys or seed phrases.</p>
<section aria-labelledby="wallet-heading"><h2 id="wallet-heading">1. Connect Wallet</h2>
<label>MetaMask provider <select id="wallet-provider"><option value="">No MetaMask detected</option></select></label>
<button id="connect-wallet" type="button">Connect MetaMask</button>
<p id="wallet-status" role="status" aria-live="polite">Not connected. Wallet access requires your click.</p>
<label>Connected public account <select id="wallet-account" disabled><option value="">Not connected</option></select></label>
<small>Use MetaMask on Sepolia (chain ID 11155111). Change the network yourself; this page never switches it. If you change accounts, click Connect MetaMask again.</small></section>
<section aria-labelledby="roles-heading"><h2 id="roles-heading">2. Select and confirm D / B / V</h2>
<p>Choose a connected account above, then assign it below. D: test deployer, 600 TESTVOTE. B: immutable vesting beneficiary. V: test voter, 400 TESTVOTE. Three distinct test addresses are required.</p>
${['D','B','V'].map(r=>`<fieldset><legend>Role ${r}</legend><label>${r} public address <input id="role-${r}" readonly autocomplete="off" placeholder="Not selected"></label><button id="assign-${r}" disabled type="button">Use selected account for ${r}</button><label><input id="confirm-${r}" type="checkbox" disabled>I confirm this public address for role ${r}</label></fieldset>`).join('')}
<label><input id="ownership" type="checkbox">I confirm ownership/control of all three test accounts</label>
<label><input id="testOnly" type="checkbox">Test-only wallets, no real financial assets</label><button id="roles" type="button" aria-describedby="roles-status">Confirm public roles</button><button id="load" type="button">Read readiness</button>
<p id="roles-status" role="status" aria-live="polite" tabindex="-1">After selecting all three accounts, tick each role, ownership and test-only, then click Confirm public roles. After refresh, Read readiness loads saved public addresses for review without requesting wallet access.</p>
<small>Account, chain or provider changes clear these confirmations. Assigned public addresses remain for review. Confirmation is an Owner attestation, not a signature or signing permission.</small></section>
<section><h2>3. Read-only checks</h2><button id="network">Read nonce / balances (2 RPCs)</button><button id="states">Read contract states</button><button id="events">Read governance events</button><p id="network-status" role="status" aria-live="polite">No RPC read requested. Manual retry only; no automatic requests.</p><pre id="network-result">No verified wallet sample yet.</pre><p>Confirm roles first to include their balances and latest/pending nonces. RPC disagreements block readiness; no balance is treated as an approved spending budget.</p></section>
<details><summary>Existing unsigned planning and reconciliation tools</summary><p><label>Proposed T0 in UTC, YYYY-MM-DDTHH:MM:SSZ <input id="t0"></label><button id="window">Generate proposed window</button></p><p>Window/budget/manifest/transaction approval remains separate.</p><p><label>Step 1–18 <input id="step" type="number" min="1" max="18" value="1"></label><button id="preview">Prepare unsigned preview</button></p><p><label>Owner-signed transaction hash (optional, future gate) <input id="hash" maxlength="66"></label><button id="receipt">Reconcile known hash</button><button id="unknown">Record unknown submission</button></p><p>No send/sign/fund action is available. Unknown transactions are never replayed.</p></details>
<pre id="report" aria-live="polite">No wallet or RPC requested on load.</pre></main><script src="/phase5-client.js"></script></body></html>`;
