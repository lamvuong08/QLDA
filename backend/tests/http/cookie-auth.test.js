import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createTokens } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';
import { memoryRepository,captureMailer,config } from '../helpers/memory.js';
const origin=config.corsOrigin;
const credentials={email:'cookie@example.test',password:' Mật khẩu123! '};
async function setup(role='CUSTOMER',overrides={}){
 const repository=memoryRepository();await repository.create({email:credentials.email,ho_ten:'Cookie Test',sdt:'0901234567',password_hash:await hashPassword(credentials.password,4)});repository.rows.get(1).role=role;
 const settings={...config,...overrides},app=createApp({config:settings,repository,mailer:captureMailer()});
 return {app,repository,settings,api:request(app),agent:request.agent(app)};
}
async function bootstrap(agent){return (await agent.get('/api/auth/csrf').set('Origin',origin).set('X-Auth-Mode','cookie').expect(200)).body.data.csrf_token;}
async function login(f){const token=await bootstrap(f.agent);return f.agent.post('/api/auth/login').set('Origin',origin).set('X-Auth-Mode','cookie').set('X-CSRF-Token',token).send(credentials).expect(200);}
const cookie=(response,name)=>response.headers['set-cookie'].find(c=>c.startsWith(name+'=')).split(';')[0];

test('browser cookie login sets HttpOnly cookies and never sends JWT in JSON',async()=>{
 const f=await setup();const response=await login(f);assert.deepEqual(Object.keys(response.body.data),['user']);assert.equal(response.body.data.user.role,'CUSTOMER');assert.equal(JSON.stringify(response.body).includes('password_hash'),false);
 const access=response.headers['set-cookie'].find(c=>c.startsWith('spa_access='));assert.match(access,/HttpOnly/i);assert.match(access,/SameSite=Strict/i);assert.match(access,/Path=\//);assert.match(access,/Max-Age=/);assert.equal(/; Secure/i.test(access),false);
 const profile=await f.agent.get('/api/users/me').expect(200);assert.equal(profile.body.data.email,credentials.email);assert.equal(profile.headers['cache-control'],'no-store');
});
test('login and logout cannot mutate a cookie session without valid CSRF and Origin',async()=>{
 const f=await setup();for(const headers of [{'X-Auth-Mode':'cookie',Origin:origin},{'X-Auth-Mode':'cookie'},{'X-Auth-Mode':'cookie',Origin:'https://evil.example'}]){const r=await f.agent.post('/api/auth/login').set(headers).send(credentials).expect(403);assert.match(r.body.code,/^CSRF_/);}
 await login(f);await f.agent.post('/api/auth/logout').set('Origin',origin).send({}).expect(403);await f.agent.get('/api/users/me').expect(200);
});
test('anonymous CSRF is rotated and cannot be replayed against a logged-in JWT',async()=>{
 const f=await setup(),old=await bootstrap(f.agent);const response=await f.agent.post('/api/auth/login').set('Origin',origin).set('X-Auth-Mode','cookie').set('X-CSRF-Token',old).send(credentials).expect(200);
 const access=cookie(response,'spa_access');
 await f.api.post('/api/auth/logout').set('Origin',origin).set('Cookie',access+'; spa_csrf='+old).set('X-CSRF-Token',old).send({}).expect(403);
 const current=await bootstrap(f.agent);assert.notEqual(current,old);await f.agent.post('/api/auth/logout').set('Origin',origin).set('X-CSRF-Token',current).send({}).expect(200);
});
test('logout clears both cookies and the browser cannot restore that session',async()=>{
 const f=await setup();await login(f);const token=await bootstrap(f.agent);const response=await f.agent.post('/api/auth/logout').set('Origin',origin).set('X-CSRF-Token',token).send({}).expect(200);
 assert.equal(response.body.data,null);assert.equal(response.headers['set-cookie'].length,2);assert.ok(response.headers['set-cookie'].every(c=>/Expires=Thu, 01 Jan 1970/i.test(c)&&/Path=\//.test(c)));
 await f.agent.get('/api/users/me').expect(401);await login(f);await f.agent.get('/api/users/me').expect(200);
});
test('Bearer compatibility returns a JWT only to non-cookie login and needs no CSRF',async()=>{
 const f=await setup();const response=await f.api.post('/api/auth/login').send(credentials).expect(200);assert.equal(typeof response.body.data.access_token,'string');assert.equal(response.headers['set-cookie'],undefined);
 await f.api.get('/api/users/me').set('Authorization','Bearer '+response.body.data.access_token).expect(200);
 await f.api.patch('/api/users/me').set('Authorization','Bearer '+response.body.data.access_token).send({ho_ten:'Bearer Updated'}).expect(200);
 await f.api.post('/api/auth/login').set('Origin',origin).set('X-Auth-Mode','bearer').send(credentials).expect(400);
});
test('cookie plus Authorization is rejected even when both identify the same account',async()=>{
 const f=await setup(),response=await login(f),access=cookie(response,'spa_access'),bearer=createTokens(config).sign({user_id:1,role:'CUSTOMER'});
 for(const authorization of ['Bearer '+bearer,'Bearer invalid','']){const r=await f.api.get('/api/users/me').set('Cookie',access).set('Authorization',authorization).expect(400);assert.equal(r.body.code,'AMBIGUOUS_AUTH');}
 await f.api.get('/api/users/me').set('Cookie','spa_access=invalid').set('Authorization','Bearer '+bearer).expect(400);
 await f.api.get('/api/users/me').set('X-Auth-Mode','cookie').set('Authorization','Bearer '+bearer).expect(400);
});
for(const role of ['CUSTOMER','STAFF','ADMIN'])test('real workspace authorization for '+role,async()=>{
 const f=await setup(role);await login(f);await f.agent.get('/api/users/me').expect(200);
 await f.agent.get('/api/auth/workspaces/staff').expect(role==='STAFF'?200:403);await f.agent.get('/api/auth/workspaces/admin').expect(role==='ADMIN'?200:403);await f.agent.get('/api/users/me').expect(200);
});
test('workspace roles and locked status come from current DB state, not JWT role claims',async()=>{
 const f=await setup('STAFF');await login(f);await f.agent.get('/api/auth/workspaces/staff').expect(200);
 f.repository.rows.get(1).role='ADMIN';await f.agent.get('/api/auth/workspaces/staff').expect(403);await f.agent.get('/api/auth/workspaces/admin').expect(200);
 f.repository.rows.get(1).trang_thai=0;await f.agent.get('/api/users/me').expect(401);await f.agent.get('/api/auth/workspaces/admin').expect(401);
 f.repository.rows.delete(1);await f.agent.get('/api/users/me').expect(401);
});
test('expired or forged cookies fail; expired sessions can still be explicitly logged out safely',async()=>{
 const f=await setup();const expired=jwt.sign({role:'ADMIN'},config.jwtSecret,{algorithm:'HS256',subject:'1',issuer:'moc-an-spa',audience:'moc-an-spa-client',expiresIn:-1});
 for(const token of [expired,'forged-token'])await f.api.get('/api/users/me').set('Cookie','spa_access='+token).expect(401);
 const bootstrapResponse=await f.api.get('/api/auth/csrf').set('Origin',origin).set('Cookie','spa_access='+expired).expect(200);const csrf=bootstrapResponse.body.data.csrf_token;
 await f.api.post('/api/auth/logout').set('Origin',origin).set('Cookie','spa_access='+expired+'; spa_csrf='+csrf).set('X-CSRF-Token',csrf).send({}).expect(200);
});
test('cookie-authenticated updates and public registration both require CSRF',async()=>{
 const f=await setup();await login(f);await f.agent.patch('/api/users/me').set('Origin',origin).send({ho_ten:'Must not save'}).expect(403);assert.equal(f.repository.rows.get(1).ho_ten,'Cookie Test');
 const csrf=await bootstrap(f.agent);await f.agent.patch('/api/users/me').set('Origin',origin).set('X-CSRF-Token',csrf).send({ho_ten:'Saved with CSRF'}).expect(200);
 await f.api.post('/api/auth/register').set('Origin',origin).set('X-Auth-Mode','cookie').send({...credentials,ho_ten:'New',sdt:'0901234567'}).expect(403);
});
test('CORS credentials and preflight are restricted to the exact configured frontend origin',async()=>{
 const f=await setup();const response=await f.api.options('/api/auth/login').set('Origin',origin).set('Access-Control-Request-Method','POST').set('Access-Control-Request-Headers','content-type,x-auth-mode,x-csrf-token').expect(204);
 assert.equal(response.headers['access-control-allow-origin'],origin);assert.equal(response.headers['access-control-allow-credentials'],'true');assert.match(response.headers['access-control-allow-headers'],/x-csrf-token/i);
 await f.api.get('/api/auth/csrf').set('Origin','https://evil.example').expect(403);
});
test('wrong password has no session cookie or JWT and rate limiting remains enforced',async()=>{
 const f=await setup('CUSTOMER',{rateLimits:{...config.rateLimits,login:1}}),csrf=await bootstrap(f.agent);
 const bad=await f.agent.post('/api/auth/login').set('Origin',origin).set('X-CSRF-Token',csrf).send({...credentials,password:'wrong'}).expect(401);assert.equal(bad.headers['set-cookie'],undefined);assert.equal(bad.body.data,null);
 await f.agent.post('/api/auth/login').set('Origin',origin).set('X-CSRF-Token',csrf).send(credentials).expect(429);
});
