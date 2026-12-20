import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { config, memoryRepository } from '../helpers/memory.js';
function app(repository) { return request(createApp({ config, repository:memoryRepository(), catalogRepository:repository, mailer:{enabled:false} })); }
test('all six catalog routes are public, paginated lists and detail objects',async()=>{
  const api=app({async list(){return{data:[{don_gia:'123.45'}],total:1};},async detail(){return{don_gia:'123.45'};}});
  for(const resource of ['categories','services','packages']){
    const r=await api.get('/api/'+resource).expect(200); assert.equal(r.body.data[0].don_gia,'123.45');assert.equal(r.body.pagination.total,1);
    await api.get('/api/'+resource+'/1').expect(200);
  }
});
test('empty lists return 200; missing/hidden detail 404',async()=>{
  const api=app({async list(){return{data:[],total:0};},async detail(){return null;}});
  const r=await api.get('/api/services').expect(200);assert.deepEqual(r.body.data,[]);assert.equal(r.body.pagination.total_pages,0);
  for(const kind of ['categories','services','packages'])await api.get(`/api/${kind}/99`).expect(404);
});
test('HTTP repeated/array/invalid query and ID return 400 before repository',async()=>{
  const api=app({async list(){throw new Error('Should not query');}});
  for(const path of ['/services?page=0','/services?limit=2&limit=3','/services?search[]=x','/services/abc','/packages?min_sessions=6&max_sessions=2','/categories?sort_by=price'])await api.get('/api'+path).expect(400);
});
test('DB failure does not expose SQL or credentials; no write endpoints',async()=>{
  const api=app({async list(){throw new Error('secret SELECT password');}});
  const r=await api.get('/api/services').expect(500);assert.equal(JSON.stringify(r.body).includes('SELECT'),false);
  await api.post('/api/services').send({}).expect(404);
});
