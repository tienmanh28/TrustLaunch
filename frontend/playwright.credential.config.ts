import {defineConfig} from '@playwright/test';
// Local-only CredentialNFT dashboard E2E against an owned Anvil fixture (not part of CI; see browser/README.md).
export default defineConfig({testDir:'./browser',testMatch:'credential-dashboard.browser.ts',timeout:60_000,workers:1,retries:0,
  outputDir:'test-results/credential',reporter:[['list'],['json',{outputFile:'test-results/credential.json'}]],
  use:{baseURL:'http://127.0.0.1:4338',viewport:{width:390,height:844},trace:'retain-on-failure'},
  webServer:{command:'bun scripts/serve-credential-fixture.ts',url:'http://127.0.0.1:4338',reuseExistingServer:false,timeout:90_000},
  projects:[{name:'credential-local-chromium',use:{browserName:'chromium'}}]});
