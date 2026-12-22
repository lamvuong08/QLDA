import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createApiClient } from '../src/services/apiClient.ts';
import { getCurrentUser, getWorkspace, loginAccount, logoutAccount, parseAccountUser } from '../src/features/auth/auth.api.ts';
import { createAuthStore } from '../src/features/auth/auth.session.ts';
import { accountNavigation, canAccess, roleHome, loginDestination } from '../src/features/auth/authorization.ts';
import { validateLogin } from '../src/features/auth/validation.ts';
const user = { user_id:1,email:'real@example.test',ho_ten:'Real Account',sdt:'0901234567',avatar:null,role:'CUSTOMER',trang_thai:1 };
const values = { email:' REAL@EXAMPLE.TEST ', password:' Mật khẩu123! ' };
const deferred = () => { let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}; };
const ok = data => Response.json({success:true,data,message:'Thành công'});

test('cookie client bootstraps CSRF before login and sends the header without a bearer token',async()=>{
 const calls=[];const request=createApiClient({baseUrl:'/api',fetcher:async(url,init)=>{calls.push({url,init});return url.endsWith('/csrf')?ok({csrf_token:'signed-token'}):ok({user});}});
 const result=await loginAccount(values,request);
 assert.deepEqual(result,user);assert.deepEqual(calls.map(c=>c.url),['/api/auth/csrf','/api/auth/login']);
 const login=calls[1].init;assert.equal(login.credentials,'include');assert.equal(login.headers['X-Auth-Mode'],'cookie');assert.equal(login.headers['X-CSRF-Token'],'signed-token');assert.equal(login.headers.Authorization,undefined);
 assert.deepEqual(JSON.parse(login.body),{email:'real@example.test',password:values.password});
});
test('CSRF is required for logout and PATCH, but GET current user does not need a bootstrap',async()=>{
 const calls=[];const request=createApiClient({baseUrl:'/api',fetcher:async(url,init)=>{calls.push([url,init]);return url.endsWith('/csrf')?ok({csrf_token:'csrf'}):ok(user);}});
 assert.deepEqual(await getCurrentUser(request),user);assert.equal(calls.length,1);
 await logoutAccount(request);await request('/users/me',{method:'PATCH',body:{ho_ten:'Changed'}});
 assert.deepEqual(calls.map(c=>c[0]),['/api/users/me','/api/auth/csrf','/api/auth/logout','/api/auth/csrf','/api/users/me']);
 assert.equal(calls[2][1].headers['X-CSRF-Token'],'csrf');assert.equal(calls[4][1].headers['X-CSRF-Token'],'csrf');
});
test('concurrent writes share CSRF bootstrap; a new write checks the cookie again',async()=>{
 const gate=deferred();let bootstraps=0,posts=0;
 const request=createApiClient({baseUrl:'/api',fetcher:async(url)=>{if(url.endsWith('/csrf')){bootstraps++;await gate.promise;return ok({csrf_token:'csrf'})}posts++;return ok({})}});
 const first=request('/one',{method:'POST',body:{}}),second=request('/two',{method:'POST',body:{}});assert.equal(bootstraps,1);gate.resolve();await Promise.all([first,second]);assert.equal(posts,2);
 await request('/three',{method:'POST',body:{}});assert.equal(bootstraps,2);
});
test('invalid or failed CSRF bootstrap never sends the protected write',async()=>{
 for(const response of [ok({}),Response.json({success:false,code:'CSRF_ORIGIN',data:null,message:'no'},{status:403})]){
  let calls=0;const request=createApiClient({baseUrl:'/api',fetcher:async()=>{calls++;return response}});
  await assert.rejects(logoutAccount(request));assert.equal(calls,1);
 }
});
test('CSRF denial does not automatically replay a POST',async()=>{
 let posts=0;const request=createApiClient({baseUrl:'/api',fetcher:async(url)=>{if(url.endsWith('/csrf'))return ok({csrf_token:'csrf'});posts++;return Response.json({success:false,code:'CSRF_INVALID',data:null,message:'bad'},{status:403})}});
 await assert.rejects(logoutAccount(request),{status:403,code:'CSRF_INVALID'});assert.equal(posts,1);
});
test('cookie login rejects a JWT in response body and malformed identities',async()=>{
 for(const data of [{user,access_token:'must-not-reach-website'},{user,token_type:'Bearer'},{user:null},{user:{...user,role:'ROOT'}}])await assert.rejects(loginAccount(values,async()=>({status:200,body:{success:true,data,message:'ok'}})),{code:'INVALID_RESPONSE'});
});
test('login validation preserves existing credential bytes and does not apply registration minimum',()=>{
 assert.deepEqual(validateLogin({email:user.email,password:'abc'}),{});assert.deepEqual(validateLogin({email:user.email,password:'        '}),{});
 for(const email of ['.a@example.test','a..b@example.test','a@b.c'])assert.ok(validateLogin({email,password:'valid'}).email);
 assert.ok(validateLogin({email:user.email,password:'ắ'.repeat(25)}).password);assert.ok(validateLogin({email:'a'.repeat(255)+'@example.test',password:'valid'}).email);
});
for(const role of ['CUSTOMER','STAFF','ADMIN'])test('role home and identity: '+role,()=>{
 assert.equal(parseAccountUser({...user,role}).role,role);assert.equal(roleHome(role),{CUSTOMER:'/ho-so',STAFF:'/nhan-vien',ADMIN:'/quan-tri'}[role]);
 assert.equal(canAccess(role),true);assert.equal(canAccess(role,['STAFF']),role==='STAFF');assert.equal(canAccess(role,['ADMIN']),role==='ADMIN');
});
test('redirect allowlist rejects external URLs, encoded tricks and unauthorized role paths',()=>{
 for(const next of ['https://evil.test','//evil.test','/\\evil.test','/dang-nhap','/dang-ky','/api/auth/login','/quan-tri','/nhan-vien','/\n/evil.test'])assert.equal(loginDestination(next,'CUSTOMER'),'/ho-so',next);
 assert.equal(loginDestination('/dat-lich/xac-nhan?service=massage','CUSTOMER'),'/dat-lich/xac-nhan?service=massage');
 assert.equal(loginDestination('/lich-hen/99', 'CUSTOMER'), '/lich-hen/99');
 assert.equal(loginDestination('/lich-hen', 'STAFF'), '/nhan-vien');
 assert.equal(loginDestination('/quan-tri','ADMIN'),'/quan-tri');assert.equal(loginDestination('/nhan-vien','ADMIN'),'/quan-tri/tai-khoan');
});
test('login uses the default destination for each role when there is no allowed next route', () => {
  assert.equal(loginDestination(null, 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination(null, 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination(null, 'CUSTOMER'), '/ho-so');
  assert.equal(loginDestination('https://elsewhere.test', 'ADMIN'), '/quan-tri/tai-khoan');
  assert.equal(loginDestination('/ho-so?tab=profile', 'ADMIN'), '/ho-so?tab=profile');
});
test('only admins can return to account management after login', () => {
  const next = '/quan-tri/tai-khoan/?tab=accounts';
  assert.equal(loginDestination(next, 'ADMIN'), '/quan-tri/tai-khoan?tab=accounts');
  assert.equal(loginDestination(next, 'STAFF'), '/nhan-vien');
  assert.equal(loginDestination(next, 'CUSTOMER'), '/ho-so');
});
test('session restoration starts loading and authenticates only after the server responds',async()=>{
 const gate=deferred();const store=createAuthStore({me:()=>gate.promise,login:async()=>user,logout:async()=>{}});const states=[];const unsubscribe=store.subscribe(()=>states.push(store.getSnapshot().status));
 const pending=store.restore();assert.equal(store.getSnapshot().status,'loading');assert.equal(store.getSnapshot().user,null);gate.resolve(user);await pending;assert.equal(store.getSnapshot().status,'authenticated');assert.deepEqual(store.getSnapshot().user,user);unsubscribe();assert.deepEqual(states,['loading','authenticated']);
});
test('401 restoration becomes anonymous while network/500/403 do not invent a session',async()=>{
 for(const error of [new ApiError(401,'UNAUTHORIZED'),new ApiError(0,'NETWORK_ERROR'),new ApiError(500,'INTERNAL_ERROR'),new ApiError(403,'FORBIDDEN')]){
  const store=createAuthStore({me:async()=>{throw error},login:async()=>user,logout:async()=>{}});await store.restore();assert.equal(store.getSnapshot().status,error.status===401?'anonymous':'error');assert.equal(store.getSnapshot().user,null);
 }
});
test('parallel restoration coalesces requests',async()=>{
 const gate=deferred();let calls=0;const store=createAuthStore({me:()=>{calls++;return gate.promise},login:async()=>user,logout:async()=>{}});
 const first=store.restore(),second=store.restore();assert.equal(calls,1);gate.resolve(user);await Promise.all([first,second]);
});
test('login confirms identity with /me instead of trusting a login role response',async()=>{
 const order=[];const store=createAuthStore({login:async input=>{order.push('login');assert.equal(input.password,values.password);return {...user,role:'ADMIN'}},me:async()=>{order.push('me');return user},logout:async()=>{}});
 assert.deepEqual(await store.login(values),user);assert.deepEqual(order,['login','me']);assert.equal(store.getSnapshot().user.role,'CUSTOMER');
});
test('old anonymous restoration cannot overwrite a newer successful login',async()=>{
 const old=deferred();let calls=0;const store=createAuthStore({me:()=>++calls===1?old.promise:Promise.resolve(user),login:async()=>user,logout:async()=>{}});
 const pending=store.restore();await store.login(values);old.reject(new ApiError(401,'UNAUTHORIZED'));await pending;assert.equal(store.getSnapshot().status,'authenticated');
});
test('failed login does not create a session',async()=>{
 const store=createAuthStore({me:async()=>user,login:async()=>{throw new ApiError(401,'UNAUTHORIZED')},logout:async()=>{}});await assert.rejects(store.login(values),{status:401});assert.equal(store.getSnapshot().status,'anonymous');
});
test('logout waits for server confirmation; failure does not falsely claim success',async()=>{
 let fail=true;const store=createAuthStore({me:async()=>user,login:async()=>user,logout:async()=>{if(fail)throw new ApiError(0,'NETWORK_ERROR')}});await store.restore();await assert.rejects(store.logout());assert.equal(store.getSnapshot().status,'authenticated');fail=false;await store.logout();assert.equal(store.getSnapshot().status,'anonymous');
});
test('a stale restore response cannot reopen a logged-out session',async()=>{
 const gate=deferred();const store=createAuthStore({me:()=>gate.promise,login:async()=>user,logout:async()=>{}});const pending=store.restore();await store.logout();gate.resolve(user);await pending;assert.equal(store.getSnapshot().status,'anonymous');
});
test('protected API 401 clears identity without creating any fake credential',async()=>{
 const store=createAuthStore({me:async()=>user,login:async()=>user,logout:async()=>{}});await store.restore();store.unauthorized();assert.deepEqual(store.getSnapshot(),{status:'anonymous',user:null,error:''});
});

test('account navigation exposes only the authenticated role workspace and own profile', () => {
 assert.deepEqual(accountNavigation(), [{href:'/dang-nhap',label:'Đăng nhập'}]);
 assert.deepEqual(accountNavigation('CUSTOMER'), [{href:'/ho-so',label:'Hồ sơ của tôi'}]);
 for (const [role, href, label] of [['STAFF','/nhan-vien','Khu vực nhân viên'], ['ADMIN','/quan-tri','Khu vực quản trị']]) {
  const links = accountNavigation(role);
  assert.deepEqual(links, [{href,label},{href:'/ho-so',label:'Hồ sơ của tôi'}]);
  assert.equal(canAccess(role, [role === 'STAFF' ? 'ADMIN' : 'STAFF']), false);
 }
});

test('background revalidation updates role from the server without remounting a denied workspace', async () => {
 const gate=deferred();let calls=0;
 const store=createAuthStore({me:()=>++calls===1?Promise.resolve({...user,role:'STAFF'}):gate.promise,login:async()=>user,logout:async()=>{}});
 await store.restore();const states=[];store.subscribe(()=>states.push(store.getSnapshot().status));
 const pending=store.restore({background:true});assert.equal(store.getSnapshot().status,'authenticated');
 gate.resolve({...user,role:'ADMIN'});await pending;
 assert.deepEqual(states,['authenticated']);assert.equal(store.getSnapshot().user.role,'ADMIN');
 assert.equal(canAccess(store.getSnapshot().user.role,['STAFF']),false);
 assert.equal(roleHome(store.getSnapshot().user.role),'/quan-tri');
});

test('background revalidation revokes a locked session and blocks access when the server is unavailable', async () => {
 for(const error of [new ApiError(401,'UNAUTHORIZED'),new ApiError(0,'NETWORK_ERROR')]){
  let calls=0;const store=createAuthStore({me:async()=>{if(++calls===1)return user;throw error},login:async()=>user,logout:async()=>{}});
  await store.restore();await store.restore({background:true});
  assert.equal(store.getSnapshot().status,error.status===401?'anonymous':'error');assert.equal(store.getSnapshot().user,null);
 }
});

test('background revalidation keeps a verified guest stable until it sees a new account', async () => {
 const gate = deferred();
 let calls = 0;
 const store = createAuthStore({
  me: async () => { if (++calls === 1) throw new ApiError(401, 'UNAUTHORIZED'); return gate.promise; },
  login: async () => user,
  logout: async () => {},
 });
 await store.restore();
 const states = [];
 store.subscribe(() => states.push(store.getSnapshot().status));
 const pending = store.restore({ background: true });
 assert.equal(store.getSnapshot().status, 'anonymous');
 gate.resolve(user);
 await pending;
 assert.deepEqual(states, ['authenticated']);
});

test('an old restore neither blocks revalidation after login nor clears its pending request', async () => {
 const old=deferred(),fresh=deferred();let calls=0;
 const store=createAuthStore({me:()=>{calls++;return calls===1?old.promise:calls===2?Promise.resolve(user):fresh.promise},login:async()=>user,logout:async()=>{}});
 const stale=store.restore();await store.login(values);
 const latest=store.restore({background:true});assert.equal(calls,3);
 old.reject(new ApiError(401,'UNAUTHORIZED'));await stale;
 const coalesced=store.restore({background:true});assert.equal(calls,3);
 fresh.resolve({...user,role:'ADMIN'});await Promise.all([latest,coalesced]);
 assert.equal(store.getSnapshot().user.role,'ADMIN');
});

test('a late restore cannot prevent checking a new anonymous session after logout', async () => {
 const old=deferred();let calls=0;
 const store=createAuthStore({me:async()=>{if(++calls===1)return old.promise;throw new ApiError(401,'UNAUTHORIZED')},login:async()=>user,logout:async()=>{}});
 const stale=store.restore();await store.logout();await store.restore();assert.equal(calls,2);
 old.resolve(user);await stale;assert.equal(store.getSnapshot().status,'anonymous');
});

test('workspace response must confirm the requested role', async () => {
 for(const role of ['STAFF','ADMIN']){
  let path;const request=async value=>{path=value;return {status:200,body:{success:true,data:{...user,role},message:'ok'}}};
  assert.equal((await getWorkspace(role,request)).role,role);
  assert.equal(path,'/auth/workspaces/'+role.toLowerCase());
  await assert.rejects(getWorkspace(role,async()=>({status:200,body:{success:true,data:user,message:'ok'}})),{status:403,code:'FORBIDDEN'});
 }
});
