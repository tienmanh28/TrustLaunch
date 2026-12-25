import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./browser',testMatch:'governance.e2e.ts',timeout:90000,workers:1,retries:0,
  outputDir:'test-results/governance',reporter:[['list'],['json',{outputFile:'test-results/governance.json'}]],
  use:{locale:'vi-VN',baseURL:'http://127.0.0.1:4336',viewport:{width:390,height:844},trace:'retain-on-failure'},
  webServer:{command:'bun scripts/serve-governance-ui-fixture.ts',url:'http://127.0.0.1:4336',reuseExistingServer:false,timeout:60000},
  projects:[{name:'governance-local-chromium',use:{browserName:'chromium'}}]});
