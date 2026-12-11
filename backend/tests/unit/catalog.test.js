import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuery, parseId } from '../../src/modules/catalog/catalog.validation.js';
import { buildQuery, escapeLike } from '../../src/modules/catalog/catalog.repository.js';
import { createCatalogService } from '../../src/modules/catalog/catalog.service.js';
test('catalog defaults and normalized whitespace', () => {
  const q = parseQuery('services', { search: '  chăm   sóc  ' }); assert.equal(q.search, 'chăm sóc'); assert.equal(q.page, 1); assert.equal(q.limit, 12);
});
test('rejects malformed IDs, arrays, duplicates and unknown parameters', () => {
  for (const id of ['0','-1','1.5','NaN','Infinity','1 OR 1=1','2147483648']) assert.throws(() => parseId(id), { status: 400 });
  for (const q of [{page:'0'},{limit:'101'},{limit:['1','2']},{'page[]':'1'},{search:['a','b']},{category_id:'x'},{sort_by:'price;DROP TABLE user'},{sort_order:'ASC'},{search:'x'.repeat(101)},{unknown:'1'}]) assert.throws(() => parseQuery('services', q), { status: 400 });
});
test('ranges reject negative, NaN, fractions, infinity and reversed values', () => {
  for (const q of [{min_price:'-1'},{min_price:'NaN'},{max_price:'Infinity'},{min_price:'1.001'},{min_price:'100.01',max_price:'100'},{min_duration:'1.5'},{min_duration:'90',max_duration:'30'}]) assert.throws(() => parseQuery('services', q), { status: 400 });
  assert.throws(() => parseQuery('packages',{min_sessions:'6',max_sessions:'2'}),{status:400});
  assert.equal(parseQuery('services',{min_price:'9999999999999.99',max_price:'9999999999999.99'}).min_price,'9999999999999.99');
});
test('resource-specific sorting and filters', () => {
  assert.throws(() => parseQuery('services',{service_id:'1'}),{status:400});
  assert.throws(() => parseQuery('services',{sort_by:'sessions'}),{status:400});
  assert.equal(parseQuery('packages',{sort_by:'sessions',service_id:'1'}).service_id,1);
});
test('SQL binds search/filter values and escapes literal LIKE wildcards', () => {
  const q = parseQuery('packages',{search:"' OR 1=1 --%_!", category_id:'1', min_price:'100',sort_by:'price',sort_order:'asc'});
  const sql = buildQuery('packages',q);
  assert.equal(sql.list.includes(q.search),false); assert.ok(sql.values.includes('100')); assert.equal(escapeLike('%_!'),'!%!_!!');
  assert.match(sql.list,/ORDER BY p.don_gia ASC, p.goi_id ASC LIMIT \? OFFSET \?/);
  assert.match(sql.count,/p.trang_thai=1 AND s.trang_thai=1 AND c.trang_thai=1/);
});
test('service returns pagination and missing resource 404; validation precedes DB', async () => {
  let calls=0; const service=createCatalogService({async list(){calls++;return{data:[],total:25};},async detail(){return null;}});
  assert.deepEqual((await service.list('services',{page:'3'})).pagination,{page:3,limit:12,total:25,total_pages:3});
  await assert.rejects(service.detail('services','999'),{status:404});
  await assert.rejects(service.list('services',{page:'0'}),{status:400}); assert.equal(calls,1);
});
