import {defineConfig} from '@playwright/test';
import {resolve} from 'node:path';
const evidence=resolve(import.meta.dirname,'../../../g2-final-ux');
export default defineConfig({testDir:'./browser',testMatch:'final-ux.e2e.ts',timeout:45000,retries:0,workers:1,outputDir:resolve(evidence,'browser-results'),reporter:[['list'],['json',{outputFile:resolve(evidence,'browser-results.json')}]],use:{baseURL:'http://127.0.0.1:4319',browserName:'chromium',trace:'retain-on-failure'},webServer:{command:`node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4319 --strictPort --outDir ${resolve(evidence,'dist')}`,url:'http://127.0.0.1:4319',reuseExistingServer:false,timeout:30000}});
