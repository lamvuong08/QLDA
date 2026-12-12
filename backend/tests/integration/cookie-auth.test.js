import { describe,it,before,after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { loadTestConfig,assertTestDatabase,setupTestDatabase } from '../../scripts/test-database.js';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';
import { hashPassword } from '../../src/utils/password.js';

describe('QLDA-13 cookie authentication and RBAC against MySQL V3', {concurrency:false},()=>{
 let config,pool,app;
 const prefix='qlda13-it-'+randomBytes(6).toString('hex')+'-';
 const password=' Integration Auth123! ';
 const users={};
 const origin=()=>config.corsOrigin;
 before(async()=>{
  config=loadTestConfig();await setupTestDatabase(config);pool=createPool(config);
  const hash=await hashPassword(password,4);
  for(const role of ['CUSTOMER','STAFF','ADMIN']){
   const email=prefix+role.toLowerCase()+'@example.test';
   const [row]=await pool.execute('INSERT INTO `user` (email,password_hash,ho_ten,sdt,role,trang_thai) VALUES (?,?,?,?,?,1)',[email,hash,'QLDA13 '+role,'0901234567',role]);
   users[role]={email,id:row.insertId};
  }
  app=createApp({config:{...config,rateLimits:{login:100,register:100}},pool,mailer:{enabled:false}});
 });
 after(async()=>{
  if(!pool)return;
  try{assertTestDatabase(config);const [[db]]=await pool.execute('SELECT DATABASE() AS name');assert.equal(db.name,config.db.database);
   await pool.execute('DELETE h FROM hoso h JOIN `user` u ON h.user_id=u.user_id WHERE u.email LIKE ?',[prefix+'%@example.test']);
   await pool.execute('DELETE FROM `user` WHERE email LIKE ?',[prefix+'%@example.test']);
  }finally{await pool.end()}
 });
 async function csrf(agent){return (await agent.get('/api/auth/csrf').set('Origin',origin()).expect(200)).body.data.csrf_token;}
 async function login(role){const agent=request.agent(app),token=await csrf(agent);
  const response=await agent.post('/api/auth/login').set('Origin',origin()).set('X-Auth-Mode','cookie').set('X-CSRF-Token',token).send({email:users[role].email,password}).expect(200);
  return {agent,response};
 }
 for(const role of ['CUSTOMER','STAFF','ADMIN'])it(role+' restores a real identity and has only its own workspace permissions',async()=>{
  const {agent,response}=await login(role);assert.equal(response.body.data.access_token,undefined);assert.equal(response.body.data.user.user_id,users[role].id);
  const me=await agent.get('/api/users/me').expect(200);assert.equal(me.body.data.role,role);
  await agent.get('/api/auth/workspaces/staff').expect(role==='STAFF'?200:403);await agent.get('/api/auth/workspaces/admin').expect(role==='ADMIN'?200:403);await agent.get('/api/users/me').expect(200);
 });
 it('CSRF cannot change a real profile or log out before validation succeeds',async()=>{
  const {agent}=await login('CUSTOMER');await agent.patch('/api/users/me').set('Origin',origin()).send({ho_ten:'Do not change'}).expect(403);
  const [[row]]=await pool.execute('SELECT ho_ten FROM `user` WHERE user_id=?',[users.CUSTOMER.id]);assert.equal(row.ho_ten,'QLDA13 CUSTOMER');
  await agent.post('/api/auth/logout').set('Origin',origin()).send({}).expect(403);await agent.get('/api/users/me').expect(200);
  await agent.post('/api/auth/logout').set('Origin',origin()).set('X-CSRF-Token',await csrf(agent)).send({}).expect(200);await agent.get('/api/users/me').expect(401);
 });
 it('a DB role change overrides the role in an already-issued cookie JWT',async()=>{
  const {agent}=await login('STAFF');await pool.execute("UPDATE `user` SET role='ADMIN' WHERE user_id=?",[users.STAFF.id]);
  try{await agent.get('/api/auth/workspaces/staff').expect(403);await agent.get('/api/auth/workspaces/admin').expect(200);assert.equal((await agent.get('/api/users/me')).body.data.role,'ADMIN');}
  finally{await pool.execute("UPDATE `user` SET role='STAFF' WHERE user_id=?",[users.STAFF.id]);}
 });
 it('locking a DB account invalidates cookie access and login',async()=>{
  const {agent}=await login('ADMIN');await pool.execute('UPDATE `user` SET trang_thai=0 WHERE user_id=?',[users.ADMIN.id]);
  try{await agent.get('/api/users/me').expect(401);await agent.get('/api/auth/workspaces/admin').expect(401);
   await request(app).post('/api/auth/login').send({email:users.ADMIN.email,password}).expect(401);
  }finally{await pool.execute('UPDATE `user` SET trang_thai=1 WHERE user_id=?',[users.ADMIN.id]);}
 });
 it('logout does not claim to revoke a copied stateless JWT before its expiry',async()=>{
  const {agent,response}=await login('CUSTOMER');const access=response.headers['set-cookie'].find(c=>c.startsWith('spa_access=')).split(';')[0].slice('spa_access='.length);
  await agent.post('/api/auth/logout').set('Origin',origin()).set('X-CSRF-Token',await csrf(agent)).send({}).expect(200);await agent.get('/api/users/me').expect(401);
  await request(app).get('/api/users/me').set('Authorization','Bearer '+decodeURIComponent(access)).expect(200);
 });
 it('wrong password and CSRF login failures leave real user rows unchanged',async()=>{
  const agent=request.agent(app),token=await csrf(agent);
  await agent.post('/api/auth/login').set('Origin',origin()).set('X-CSRF-Token',token).send({email:users.CUSTOMER.email,password:'wrong'}).expect(401);
  await agent.get('/api/users/me').expect(401);const [[row]]=await pool.execute('SELECT COUNT(*) AS n FROM `user` WHERE email LIKE ?',[prefix+'%@example.test']);assert.equal(row.n,3);
 });
});
