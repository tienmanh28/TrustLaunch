import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./browser',testMatch:'vesting.e2e.ts',timeout:45_000,workers:1,retries:0,
  outputDir:'test-results/vesting',reporter:[['list'],['json',{outputFile:'test-results/vesting.json'}]],
  use:{locale:'vi-VN',baseURL:'http://127.0.0.1:4334',viewport:{width:390,height:844},trace:'retain-on-failure'},
  webServer:{command:'bun scripts/serve-vesting-fixture.ts',url:'http://127.0.0.1:4334',reuseExistingServer:false,timeout:45_000},
  projects:[{name:'vesting-local-chromium',use:{browserName:'chromium'}}],
});
