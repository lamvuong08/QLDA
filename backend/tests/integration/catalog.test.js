import { describe,it,before,after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import request from 'supertest';
import { loadTestConfig,setupTestDatabase,assertTestDatabase } from '../../scripts/test-database.js';
import { createPool } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';

describe('catalog with MySQL V3', {concurrency:false},()=>{
 let config,pool,api,ids={},hidden=[];
 before(async()=>{
  config=loadTestConfig();await setupTestDatabase(config);pool=createPool(config);
  const source=await readFile(new URL('../../../database/seeds/02_service_catalog_seed.sql',import.meta.url),'utf8');
  const c=await mysql.createConnection({...config.db,multipleStatements:true});
  try{await c.query(source.replaceAll('`web_spa_v3`','`'+config.db.database+'`'));await c.query(source.replaceAll('`web_spa_v3`','`'+config.db.database+'`'));}finally{await c.end();}
  const [[cat]]=await pool.execute("SELECT danhmuc_id FROM danhmuc WHERE ten_danh_muc='Massage'");ids.category=cat.danhmuc_id;
  const [[skin]]=await pool.execute("SELECT danhmuc_id FROM danhmuc WHERE ten_danh_muc='Chăm sóc da'");ids.skin=skin.danhmuc_id;
  const [[s]]=await pool.execute("SELECT dichvu_id FROM dichvu WHERE danhmuc_id=? AND ten_dich_vu='Massage thư giãn'",[ids.category]);ids.service=s.dichvu_id;
  const [[p]]=await pool.execute('SELECT goi_id FROM goilieutrinh WHERE dichvu_id=?',[ids.service]);ids.package=p.goi_id;
  const [hc]=await pool.execute("INSERT INTO danhmuc(ten_danh_muc,trang_thai) VALUES ('Integration Hidden',0)");ids.hiddenCategory=hc.insertId;
  for(const [cat,status,name] of [[ids.category,0,'Hidden service'],[ids.hiddenCategory,1,'Hidden parent'],[ids.category,1,'Literal %_!']]){
    const [r]=await pool.execute('INSERT INTO dichvu(danhmuc_id,ten_dich_vu,don_gia,thoi_luong,trang_thai) VALUES (?,?,123.45,60,?)',[cat,'Integration '+name,status]);hidden.push(r.insertId);
  }
  const [hp]=await pool.execute("INSERT INTO goilieutrinh(dichvu_id,ten_goi,so_buoi,don_gia,thoi_han_ngay,trang_thai) VALUES (?,'Integration Hidden',3,234.56,90,0)",[ids.service]);ids.hiddenPackage=hp.insertId;
  api=request(createApp({config,pool,mailer:{enabled:false}}));
 });
 after(async()=>{
  if(!pool)return;
  try{assertTestDatabase(config);await pool.execute('DELETE FROM goilieutrinh WHERE goi_id=?',[ids.hiddenPackage??0]);for(const id of hidden)await pool.execute('DELETE FROM dichvu WHERE dichvu_id=?',[id]);await pool.execute('DELETE FROM danhmuc WHERE danhmuc_id=?',[ids.hiddenCategory??0]);}finally{await pool.end();}
 });
 it('seed is idempotent: three categories, nine services, six packages',async()=>{
  const [[r]]=await pool.execute("SELECT COUNT(*) AS n FROM dichvu s JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id WHERE c.ten_danh_muc IN ('Massage','Chăm sóc da','Gội đầu') AND s.ten_dich_vu NOT LIKE 'Integration%'");assert.equal(r.n,9);
  const r2=await api.get('/api/categories?limit=100').expect(200);
  assert.equal(r2.body.data.filter(x=>['Massage','Chăm sóc da','Gội đầu'].includes(x.ten_danh_muc)).length,3);
  const [[p]]=await pool.execute("SELECT COUNT(*) AS n FROM goilieutrinh WHERE ten_goi LIKE 'Gói %' AND dichvu_id IN (SELECT dichvu_id FROM dichvu WHERE danhmuc_id IN (?,?))",[ids.category,ids.skin]);assert.equal(p.n,6);
 });
 it('all public details have correct joined data and DECIMAL strings',async()=>{
  for(const [kind,id] of [['categories',ids.category],['services',ids.service],['packages',ids.package]]){
   const r=await api.get(`/api/${kind}/${id}`).expect(200);assert.equal(r.body.success,true);
   if(kind!=='categories'){assert.equal(typeof r.body.data.don_gia,'string');assert.equal(r.body.data.danhmuc_id,ids.category);}
  }
 });
 it('Vietnamese accent-insensitive search, whitespace normalization and literal wildcards',async()=>{
  const r=await api.get('/api/services').query({search:'  cham   soc  ',category_id:ids.skin}).expect(200);assert.equal(r.body.data.length,3);
  const literal=await api.get('/api/services').query({search:'%_!'}).expect(200);assert.equal(literal.body.data.length,1);assert.ok(literal.body.data[0].ten_dich_vu.includes('%_!'));
  const injected=await api.get('/api/services').query({search:"' OR 1=1 --"}).expect(200);assert.equal(injected.body.pagination.total,0);
 });
 it('combined category, inclusive price and duration filters',async()=>{
  const r=await api.get('/api/services').query({category_id:ids.category,min_price:'200000',max_price:'300000',min_duration:'60',max_duration:'90'}).expect(200);
  assert.equal(r.body.data.length,2);assert.ok(r.body.data.every(x=>x.danhmuc_id===ids.category&&Number(x.don_gia)>=200000&&Number(x.don_gia)<=300000&&x.thoi_luong>=60));
 });
 it('stable sorting/pagination with ties and correct COUNT',async()=>{
  const a=await api.get('/api/services').query({search:'Massage',category_id:ids.category,sort_by:'duration',sort_order:'asc',limit:'2',page:'1'}).expect(200);
  const b=await api.get('/api/services').query({search:'Massage',category_id:ids.category,sort_by:'duration',sort_order:'asc',limit:'2',page:'2'}).expect(200);
  assert.equal(a.body.pagination.total,3);assert.equal(a.body.pagination.total_pages,2);assert.equal(a.body.data.length,2);assert.equal(b.body.data.length,1);
  assert.equal(a.body.data.some(x=>b.body.data.some(y=>y.dichvu_id===x.dichvu_id)),false);
  const desc=await api.get('/api/services?limit=100&sort_by=price&sort_order=desc').expect(200);
  assert.ok(desc.body.data.every((x,i,a)=>!i||Number(a[i-1].don_gia)>=Number(x.don_gia)));
  const ties=await api.get('/api/services?limit=100&sort_by=duration&sort_order=asc').expect(200);
  assert.ok(ties.body.data.some((x,i,a)=>i&&x.thoi_luong===a[i-1].thoi_luong));
  assert.ok(ties.body.data.every((x,i,a)=>!i||x.thoi_luong>a[i-1].thoi_luong||(x.thoi_luong===a[i-1].thoi_luong&&x.dichvu_id>a[i-1].dichvu_id)));
 });
 it('hidden services, hidden categories and hidden packages return 404',async()=>{
  for(const [kind,id]of [['categories',ids.hiddenCategory],['services',hidden[0]],['services',hidden[1]],['packages',ids.hiddenPackage]])await api.get(`/api/${kind}/${id}`).expect(404);
 });
 it('packages disappear when parent service or category is hidden',async()=>{
  await pool.execute('UPDATE dichvu SET trang_thai=0 WHERE dichvu_id=?',[ids.service]);
  try{await api.get('/api/packages/'+ids.package).expect(404);const r=await api.get('/api/packages').query({service_id:ids.service}).expect(200);assert.equal(r.body.data.length,0);}finally{await pool.execute('UPDATE dichvu SET trang_thai=1 WHERE dichvu_id=?',[ids.service]);}
  await pool.execute('UPDATE danhmuc SET trang_thai=0 WHERE danhmuc_id=?',[ids.category]);
  try{await api.get('/api/services/'+ids.service).expect(404);await api.get('/api/packages/'+ids.package).expect(404);}finally{await pool.execute('UPDATE danhmuc SET trang_thai=1 WHERE danhmuc_id=?',[ids.category]);}
 });
 it('package price means whole package; duration from service; sessions intersection',async()=>{
  const r=await api.get('/api/packages').query({search:'Massage',category_id:ids.category,min_sessions:'3',max_sessions:'5',min_price:'500000',max_price:'900000',min_duration:'30',max_duration:'90',sort_by:'sessions',sort_order:'asc'}).expect(200);
  assert.equal(r.body.data.length,3);assert.deepEqual(r.body.data.map(x=>x.so_buoi),[3,4,5]);
  const single=await api.get('/api/packages').query({service_id:ids.service,category_id:ids.category}).expect(200);assert.equal(single.body.data[0].goi_id,ids.package);assert.equal(single.body.data[0].thoi_luong,30);assert.equal(single.body.data[0].don_gia,'500000.00');
 });
 it('name/newest sorting and empty/out-of-range pages',async()=>{
  for(const kind of ['services','packages'])for(const sort_by of ['name','newest'])await api.get('/api/'+kind).query({sort_by,sort_order:'asc'}).expect(200);
  const r=await api.get('/api/packages?page=1000000').expect(200);assert.deepEqual(r.body.data,[]);assert.ok(r.body.pagination.total>0);
  const empty=await api.get('/api/services?search=NeverMatchAnything29').expect(200);assert.equal(empty.body.pagination.total,0);
 });
 it('400 validation, missing IDs404 and no writes to booking/payment tables',async()=>{
  for(const path of ['/services/abc','/services/0','/packages?min_sessions=5&max_sessions=2','/services?min_price=2&max_price=1','/services?sort_by=evil','/packages?limit=1&limit=2'])await api.get('/api'+path).expect(400);
  await api.get('/api/services/2147483647').expect(404);
  for(const t of ['donhang','ct_donhang','lichhen','thanhtoan']){const [[r]]=await pool.execute(`SELECT COUNT(*) AS n FROM ${t}`);assert.equal(r.n,0);}
 });
});
