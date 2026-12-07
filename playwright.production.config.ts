import { defineConfig } from '@playwright/test';
import base from './playwright.config';

process.env.PLAYWRIGHT_BASE_URL='http://localhost:3001';
export default defineConfig(base,{
  reporter:[['list'],['html',{open:'never'}],['json',{outputFile:'test-results/release-results.json'}]],
  use:{...base.use,baseURL:process.env.PLAYWRIGHT_BASE_URL},
  webServer:{command:process.platform==='win32'?'npm.cmd run start -- --port 3001':'npm run start -- --port 3001',url:process.env.PLAYWRIGHT_BASE_URL,reuseExistingServer:false},
});
