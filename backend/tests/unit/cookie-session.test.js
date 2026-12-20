import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCookieSession } from '../../src/services/cookie-session.js';
import { createTokens } from '../../src/utils/jwt.js';
import { config } from '../helpers/memory.js';
function setup(overrides={}) {
 const settings={...config,...overrides},tokens=createTokens(settings),service=createCookieSession(settings,tokens),cookies=[];
 const res={cookie(name,value,options){cookies.push({name,value,options})},clearCookie(name,options){cookies.push({name,clear:true,options})},set(){}};
 const req={headers:{origin:settings.corsOrigin},authCookies:{}};
 return {service,tokens,cookies,res,req};
}
test('CSRF token is signed, expiring, matched to the cookie and bound to the access JWT',()=>{
 const f=setup();const anonymous=f.service.bootstrap(f.req,f.res);assert.equal(f.service.validCsrf(anonymous,undefined),true);
 const first=f.tokens.sign({user_id:1,role:'CUSTOMER'}),other=f.tokens.sign({user_id:2,role:'CUSTOMER'});
 f.service.setSession(f.res,first);const csrf=f.cookies.at(-1).value;
 assert.equal(f.service.validCsrf(csrf,first),true);assert.equal(f.service.validCsrf(csrf,other),false);assert.equal(f.service.validCsrf(csrf,undefined),false);assert.equal(f.service.validCsrf(anonymous,first),false);
 const forged=csrf.slice(0,-1)+(csrf.endsWith('a')?'b':'a');assert.equal(f.service.validCsrf(forged,first),false);
 assert.equal(setup({jwtSecret:'different-test-secret-with-at-least-32-characters'}).service.validCsrf(csrf,first),false);
});
test('CSRF expires after fifteen minutes without extending the authentication token',t=>{
 const f=setup(),base=Date.now();const csrf=f.service.bootstrap(f.req,f.res);
 t.mock.method(Date,'now',()=>base+16*60*1000);assert.equal(f.service.validCsrf(csrf,undefined),false);
});
test('bootstrap reuses a valid cookie to avoid invalidating concurrent writes',()=>{
 const f=setup();const token=f.service.bootstrap(f.req,f.res);const count=f.cookies.length;
 assert.equal(f.service.bootstrap({...f.req,authCookies:{csrf:token}},f.res),token);assert.equal(f.cookies.length,count);
});
test('cookie parsing rejects duplicate, malformed and oversized authentication cookies',()=>{
 const f=setup();for(const cookie of ['spa_access=a; spa_access=b','spa_csrf=%ZZ','spa_access=','spa_access='+'x'.repeat(4097)])assert.throws(()=>f.service.readCookies({headers:{cookie}}),{status:400});
 assert.deepEqual(f.service.readCookies({headers:{cookie:'other=hello; spa_access=a.b.c; spa_csrf=token'}}),{access:'a.b.c',csrf:'token'});
});
test('production cookies are host-only HttpOnly/Secure/Strict and expire with JWT',()=>{
 const f=setup({nodeEnv:'production'}),jwt=f.tokens.sign({user_id:1,role:'ADMIN'});f.service.setSession(f.res,jwt);
 const access=f.cookies[0];assert.equal(access.name,'__Host-spa_access');assert.equal(access.options.httpOnly,true);assert.equal(access.options.secure,true);assert.equal(access.options.sameSite,'strict');assert.equal(access.options.path,'/');assert.equal(access.options.domain,undefined);
 assert.ok(access.options.maxAge>0&&access.options.maxAge<=3600000);assert.ok(Math.abs(access.options.maxAge-(f.tokens.verify(jwt).exp*1000-Date.now()))<100);
 f.service.clear(f.res);assert.equal(f.cookies.at(-1).name,'__Host-spa_csrf');assert.equal(f.cookies.at(-1).clear,true);assert.equal(f.cookies.at(-1).options.path,'/');
});
test('unsafe cookie requests require exact origin, CSRF signature/pair and JSON',()=>{
 const f=setup(),csrf=f.service.bootstrap(f.req,f.res),valid={method:'POST',authMode:'cookie',authCookies:{csrf},headers:{origin:config.corsOrigin,'x-csrf-token':csrf},is:()=>true};
 let called=false;f.service.protect(valid,{},()=>{called=true});assert.equal(called,true);
 for(const req of [{...valid,headers:{...valid.headers,origin:'http://localhost:5173.evil.test'}},{...valid,headers:{...valid.headers,'sec-fetch-site':'cross-site'}},{...valid,headers:{...valid.headers,origin:undefined}},{...valid,headers:{...valid.headers,'x-csrf-token':'wrong'}},{...valid,authCookies:{} }])assert.throws(()=>f.service.protect(req,{},()=>{}),{status:403});
 assert.throws(()=>f.service.protect({...valid,is:()=>false},{},()=>{}),{status:415});
});
