import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
test('test server CLI refuses the main DB and non-test mode before connecting',()=>{
 for(const override of [{NODE_ENV:'test',DB_NAME:'web_spa_v3'},{NODE_ENV:'development',DB_NAME:'web_spa_test_qlda13'}]){
  const result=spawnSync(process.execPath,['scripts/start-test-server.js'],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:3000,env:{...process.env,...override,DB_USER:'guard-test-no-connection',JWT_SECRET:'guard-test-only-secret-with-at-least-32-characters',MAIL_MODE:'disabled',SMTP_PORT:'1025'}});
  assert.equal(result.status,1);assert.match(result.stderr,/DB_NAME=web_spa_test/);assert.equal(result.stdout.includes('Backend TEST:'),false);
 }
});
