import { authModeErrors, errorResponses } from './openapi-errors.js';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const root=new URL('../../',import.meta.url);
async function save(path,value){const url=new URL(path,root);await mkdir(new URL('.',url),{recursive:true});await writeFile(url,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');}
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const categories=[
 {name:'Massage',description:'Các liệu pháp massage giúp cơ thể thư giãn và giảm căng mỏi.'},
 {name:'Chăm sóc da',description:'Các liệu trình làm sạch, dưỡng ẩm và chăm sóc da mặt.'},
 {name:'Gội đầu',description:'Gội đầu kết hợp xoa bóp đầu, vai và cổ.'},
];
const services=[
 {name:'Massage thư giãn',short:'Massage toàn thân nhẹ nhàng, giúp cơ thể thả lỏng.',detail:'Các động tác vuốt, xoa và ấn nhẹ kết hợp tinh dầu, phù hợp khi bạn cần nghỉ ngơi sau ngày làm việc.',benefits:'Giúp thả lỏng cơ bắp, tinh thần thoải mái và dễ nghỉ ngơi hơn.',process:'1. Tư vấn và chọn tinh dầu. 2. Làm ấm cơ thể. 3. Massage lưng, vai, tay và chân. 4. Nghỉ ngơi, dùng trà.'},
 {name:'Massage đá nóng',short:'Massage kết hợp đá nóng, làm ấm và thư giãn cơ thể.',detail:'Đá bazan được làm ấm vừa phải, đặt và di chuyển dọc các vùng cơ căng mỏi cùng động tác massage.',benefits:'Giữ ấm cơ thể, giúp cơ bắp thả lỏng và mang lại cảm giác dễ chịu.',process:'1. Tư vấn và kiểm tra độ ấm của đá. 2. Thoa tinh dầu. 3. Massage kết hợp đá nóng. 4. Lau sạch và nghỉ ngơi.'},
 {name:'Massage vai gáy',short:'Tập trung vào vùng cổ, vai và gáy thường bị căng mỏi.',detail:'Dành cho người ngồi nhiều hoặc làm việc với máy tính, lực tay được điều chỉnh theo cảm nhận của khách.',benefits:'Giúp vùng cổ, vai, gáy bớt căng mỏi và vận động thoải mái hơn.',process:'1. Trao đổi về vùng căng mỏi. 2. Chườm ấm. 3. Massage cổ, vai, gáy và lưng trên. 4. Giãn cơ nhẹ.'},
 {name:'Chăm sóc da cơ bản',short:'Làm sạch và cấp ẩm cho da, phù hợp chăm sóc định kỳ.',detail:'Liệu trình ngắn gồm làm sạch, đắp mặt nạ và dưỡng ẩm, phù hợp với người mới bắt đầu chăm sóc da.',benefits:'Giúp da sạch, mềm và ẩm mịn hơn.',process:'1. Tẩy trang, rửa mặt. 2. Tẩy tế bào chết nhẹ. 3. Đắp mặt nạ. 4. Thoa kem dưỡng và kem chống nắng.'},
 {name:'Chăm sóc da chuyên sâu',short:'Làm sạch kỹ và dưỡng da nhiều bước theo tình trạng da.',detail:'Nhân viên xem tình trạng da, sau đó làm sạch kỹ, xoa bóp mặt và dùng tinh chất, mặt nạ phù hợp.',benefits:'Giúp da sạch thoáng, được cấp ẩm và trông tươi tắn hơn.',process:'1. Xem tình trạng da. 2. Làm sạch và xông hơi. 3. Lấy bã nhờn. 4. Thoa tinh chất, xoa bóp mặt. 5. Đắp mặt nạ và dưỡng ẩm.'},
 {name:'Chăm sóc da dịu nhẹ',short:'Các bước làm dịu và cấp ẩm, dành cho làn da nhạy cảm.',detail:'Dùng sản phẩm dịu nhẹ, hạn chế ma sát và ưu tiên phục hồi độ ẩm cho da.',benefits:'Giúp da dễ chịu, ẩm mượt và bớt cảm giác khô căng.',process:'1. Trao đổi về tiền sử kích ứng. 2. Làm sạch dịu nhẹ. 3. Chườm mát. 4. Đắp mặt nạ cấp ẩm. 5. Thoa kem dưỡng.'},
 {name:'Gội đầu dưỡng sinh',short:'Gội đầu kết hợp bấm huyệt nhẹ vùng đầu, vai và cổ.',detail:'Kết hợp làm sạch tóc với các động tác day, ấn nhẹ trên đầu, cổ và vai.',benefits:'Giúp da đầu sạch thoáng, đầu và vai cổ thư giãn.',process:'1. Chải tóc, làm ấm vai cổ. 2. Day ấn nhẹ vùng đầu. 3. Gội và xả. 4. Sấy khô tóc.'},
 {name:'Gội đầu thư giãn',short:'Gội sạch và xoa bóp da đầu chậm rãi, nhẹ nhàng.',detail:'Thời gian xoa bóp da đầu dài hơn, kết hợp đắp khăn ấm vùng mắt và cổ.',benefits:'Giúp tóc sạch, da đầu dễ chịu và tinh thần thư thái.',process:'1. Chải tóc, đắp khăn ấm. 2. Gội lần một. 3. Xoa bóp da đầu. 4. Gội lần hai, xả tóc. 5. Sấy khô.'},
 {name:'Gội đầu thảo mộc',short:'Gội đầu bằng nước thảo mộc nấu ấm, hương thơm tự nhiên.',detail:'Dùng nước nấu từ bồ kết, vỏ bưởi, sả và hương nhu, kết hợp ủ tóc và xoa bóp đầu, vai, cổ.',benefits:'Giúp tóc sạch, mềm mượt và lưu hương thảo mộc nhẹ.',process:'1. Chuẩn bị nước thảo mộc ấm. 2. Gội sạch. 3. Xoa bóp đầu, vai, cổ. 4. Ủ và xả tóc bằng nước thảo mộc. 5. Sấy khô.'},
];
const note='Vui lòng báo trước nếu bạn đang mang thai, dị ứng hoặc có bệnh lý. Dịch vụ không thay thế tư vấn hay điều trị y khoa.';
const policy='Vui lòng đến spa thanh toán đủ một lần trước khi bắt đầu liệu trình.';
let sql='-- Sample data: prices are illustrative, not official spa prices.\n-- Run once at a time; skips existing names, never updates/deletes existing rows.\nUSE `web_spa_v3`;\nSTART TRANSACTION;\n';
for(const c of categories)sql+=`INSERT INTO danhmuc(ten_danh_muc,mo_ta) SELECT ${quote(c.name)},${quote(c.description)} WHERE NOT EXISTS(SELECT 1 FROM danhmuc WHERE ten_danh_muc=${quote(c.name)});\n`;
for(let i=0;i<services.length;i++){
 const s=services[i],name=quote(s.name),cat=quote(categories[Math.floor(i/3)].name),pack=quote('Gói '+s.name),sessions=3+i;
 sql+=`INSERT INTO dichvu(danhmuc_id,ten_dich_vu,mo_ta_ngan,mo_ta_chi_tiet,loi_ich,quy_trinh,luu_y,don_gia,thoi_luong) SELECT c.danhmuc_id,${name},${[s.short,s.detail,s.benefits,s.process,note].map(quote).join(',')},${200000+i*50000},${30+(i%3)*30} FROM danhmuc c WHERE c.ten_danh_muc=${cat} AND NOT EXISTS(SELECT 1 FROM dichvu s WHERE s.danhmuc_id=c.danhmuc_id AND s.ten_dich_vu=${name});\n`;
 if(i<6)sql+=`INSERT INTO goilieutrinh(dichvu_id,ten_goi,mo_ta,so_buoi,don_gia,thoi_han_ngay,chinh_sach) SELECT s.dichvu_id,${pack},${quote(`Liệu trình ${sessions} buổi ${s.name.toLowerCase()}, sử dụng trong 90 ngày.`)},${sessions},${500000+i*200000},90,${quote(policy)} FROM dichvu s JOIN danhmuc c ON c.danhmuc_id=s.danhmuc_id WHERE s.ten_dich_vu=${name} AND c.ten_danh_muc=${cat} AND NOT EXISTS(SELECT 1 FROM goilieutrinh p WHERE p.dichvu_id=s.dichvu_id AND p.ten_goi=${pack});\n`;
}
sql+='COMMIT;\n';await save('database/seeds/02_service_catalog_seed.sql',sql);
function request(name,path,status=200,checks=[]){return{name,request:{method:'GET',url:'{{base_url}}'+path,auth:{type:'noauth'},description:`Expected ${status}. No JWT. Searches require the sample catalog seed.`},event:[{listen:'test',script:{type:'text/javascript',exec:[`pm.test('HTTP ${status}',()=>pm.response.to.have.status(${status}));`,'const json=pm.response.json();',`pm.test('Envelope',()=>{pm.expect(json.success).to.eql(${status===200});pm.expect(json.message).to.be.a('string');});`,...checks]}}]};}
const positive=["pm.test('Nonempty fixture result',()=>pm.expect(json.data.length).to.be.above(0));"];
const listCheck="pm.test('List and pagination',()=>{pm.expect(json.data).to.be.an('array');pm.expect(json.pagination.total).to.be.at.least(json.data.length);pm.expect(json.pagination.limit).to.be.at.most(100);});";
const saveId=(key,field)=>`pm.environment.set('${key}',json.data[0].${field});`;
const groups=[
 {name:'01 Categories',item:[request('Get Categories','/api/categories?search=Massage',200,[listCheck,...positive,saveId('category_id','danhmuc_id')]),request('Category detail','/api/categories/{{category_id}}',200,["pm.test('Matching category',()=>pm.expect(json.data.danhmuc_id).to.eql(Number(pm.environment.get('category_id'))));"])]},
 {name:'02 Services',item:[request('Get Services','/api/services?search=Massage',200,[listCheck,...positive,saveId('service_id','dichvu_id')]),request('Service detail','/api/services/{{service_id}}',200,["pm.test('Detail and exact price',()=>{pm.expect(json.data.dichvu_id).to.eql(Number(pm.environment.get('service_id')));pm.expect(json.data.don_gia).to.be.a('string');pm.expect(json.data).to.have.property('quy_trinh');});"])]},
 {name:'03 Service Search',item:[request('Vietnamese search','/api/services?search=cham%20soc',200,[...positive,"pm.test('Search content',()=>json.data.forEach(x=>pm.expect(x.ten_dich_vu.toLowerCase()).to.include('chăm sóc')));"]),request('No results','/api/services?search=absent-{{$guid}}',200,["pm.test('Empty',()=>{pm.expect(json.data).to.eql([]);pm.expect(json.pagination.total).to.eql(0);});"])]},
 {name:'04 Service Filters',item:[request('Price duration category intersection','/api/services?search=Massage&category_id={{category_id}}&min_price=200000&max_price=700000&min_duration=30&max_duration=90',200,[...positive,"pm.test('Filters',()=>json.data.forEach(x=>{pm.expect(x.danhmuc_id).to.eql(Number(pm.environment.get('category_id')));pm.expect(Number(x.don_gia)).within(200000,700000);pm.expect(x.thoi_luong).within(30,90);}));"])]},
 {name:'05 Sorting and Pagination',item:[request('Price ASC page1','/api/services?search=Massage&sort_by=price&sort_order=asc&page=1&limit=2',200,[...positive,"pm.test('Sorted paged',()=>{pm.expect(json.data).to.have.lengthOf(2);pm.expect(Number(json.data[0].don_gia)).to.be.at.most(Number(json.data[1].don_gia));pm.environment.set('first_page_ids',JSON.stringify(json.data.map(x=>x.dichvu_id)));});"]),request('Page2','/api/services?search=Massage&sort_by=price&sort_order=asc&page=2&limit=2',200,[...positive,"pm.test('No page overlap',()=>{const prev=JSON.parse(pm.environment.get('first_page_ids'));json.data.forEach(x=>pm.expect(prev).not.to.include(x.dichvu_id));});"])]},
 {name:'06 Packages',item:[request('Get Packages','/api/packages?search=Massage',200,[listCheck,...positive,saveId('package_id','goi_id')]),request('Package detail','/api/packages/{{package_id}}',200,["pm.test('Package fields',()=>{pm.expect(json.data.goi_id).to.eql(Number(pm.environment.get('package_id')));pm.expect(json.data.so_buoi).to.be.at.least(2);pm.expect(json.data.thoi_han_ngay).to.be.above(0);pm.expect(json.data.don_gia).to.be.a('string');});"])]},
 {name:'07 Package Search and Filters',item:[request('Package sessions and total price','/api/packages?search=Massage&min_sessions=3&max_sessions=8&min_price=500000&max_price=2000000&sort_by=sessions&sort_order=asc',200,[...positive,"pm.test('Package filters and sorting',()=>{let prev=0;json.data.forEach(x=>{pm.expect(x.so_buoi).within(3,8);pm.expect(x.so_buoi).at.least(prev);prev=x.so_buoi;pm.expect(Number(x.don_gia)).within(500000,2000000);});});"])]},
 {name:'08 Validation',item:['/services/abc','/services?page=0','/services?limit=101','/services?min_price=2&max_price=1','/packages?min_sessions=9&max_sessions=2','/services?sort_by=bad','/services?limit=1&limit=2'].map((p,i)=>request('Invalid '+i,'/api'+p,400,["pm.test('Validation code',()=>pm.expect(json.code).to.eql('VALIDATION_ERROR'));"]))},
 {name:'09 Security',item:[request('SQL-looking search is literal','/api/services?search=%27%20OR%201%3D1%20--',200,["pm.test('No SQL leak',()=>{pm.expect(json.data).to.eql([]);pm.expect(JSON.stringify(json)).not.to.include('sqlMessage');});"]),request('Sort injection rejected','/api/services?sort_by=price%3BDROP%20TABLE%20user',400),request('Unknown detail','/api/packages/2147483647',404)]},
 {name:'10 Hidden Resources - optional fixture IDs',description:'Not in main Runner. IDs must be supplied from isolated integration fixtures or known hidden test rows. Never hide real data just for testing.',item:['category','service','package'].map((x,i)=>request('Hidden '+x,`/api/${['categories','services','packages'][i]}/{{hidden_${x}_id}}`,404))},
];
await save('tests/postman/Service_Catalog_API.postman_collection.json',{info:{name:'QLDA-29 Service Catalog API',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',description:'Run groups01–09 after the sample catalog seed; group10 requires hidden fixture IDs separately. No authentication, no writes.'},auth:{type:'noauth'},item:groups});
const env=JSON.parse(await readFile(new URL('tests/postman/Local.postman_environment.json',root),'utf8'));
for(const key of ['category_id','service_id','package_id','hidden_category_id','hidden_service_id','hidden_package_id','first_page_ids'])if(!env.values.some(v=>v.key===key))env.values.push({key,value:'',enabled:true});
await save('tests/postman/Local.postman_environment.json',env);
const parameters=[['search','string'],['category_id','integer'],['min_price','string'],['max_price','string'],['min_duration','integer'],['max_duration','integer'],['sort_by','string'],['sort_order','string'],['page','integer'],['limit','integer']];
const integer = { type: 'integer' };
const text = { type: 'string' };
const optionalText = { type: 'string', nullable: true };
const money = { type: 'string', pattern: '^\\d+\\.\\d{2}$', example: '450000.00' };
const object = properties => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});
const category = { danhmuc_id: integer, ten_danh_muc: text };
const service = { dichvu_id: integer, ten_dich_vu: text, thoi_luong: integer };
const schemas = {
  categories: object({ ...category, mo_ta: optionalText, hinh_anh: optionalText }),
  services: object({
    ...category, ...service, mo_ta_ngan: optionalText, mo_ta_chi_tiet: optionalText,
    loi_ich: optionalText, quy_trinh: optionalText, luu_y: optionalText, don_gia: money, hinh_anh: optionalText,
  }),
  packages: object({
    ...category, ...service, goi_id: integer, ten_goi: text, mo_ta: optionalText,
    so_buoi: integer, don_gia: money, thoi_han_ngay: integer, chinh_sach: optionalText, hinh_anh: optionalText,
  }),
  Error: object({ success: { type: 'boolean', enum: [false] }, data: { type: 'object', nullable: true }, code: text, message: text }),
};
const pagination = object({ page: integer, limit: integer, total: integer, total_pages: integer });
const success = (kind, list) => {
  const row = { $ref: '#/components/schemas/' + kind };
  return { description: 'Thành công', content: { 'application/json': { schema: object({
    success: { type: 'boolean', enum: [true] },
    message: text,
    data: list ? { type: 'array', items: row } : row,
    ...(list ? { pagination } : {}),
  }) } } };
};
const errors = detail => errorResponses({
  400: [...authModeErrors, 'VALIDATION_ERROR'],
  ...(detail ? { 404: ['NOT_FOUND'] } : {}),
  429: ['RATE_LIMITED'],
  500: ['INTERNAL_ERROR'],
});
const paths={};
for(const kind of ['categories','services','packages']){
 const ps=kind==='categories'?parameters.filter(([n])=>['search','page','limit'].includes(n)):[...parameters,...(kind==='packages'?[['service_id','integer'],['min_sessions','integer'],['max_sessions','integer']]:[])];
 const parameterSchema=(name,type)=>{
  if(name==='sort_by')return{type,enum:kind==='packages'?['name','price','duration','sessions','newest']:['name','price','duration','newest'],default:'newest'};
  if(name==='sort_order')return{type,enum:['asc','desc'],default:'desc'};
  if(name==='search')return{type,maxLength:100};
  if(name.includes('price'))return{type,pattern:'^\\d{1,13}(?:\\.\\d{1,2})?$'};
  return{type,minimum:name.includes('duration')||name.includes('sessions')?0:1,maximum:name==='limit'?100:name==='page'?1000000:name.includes('duration')?1440:2147483647,...(name==='page'?{default:1}:name==='limit'?{default:12}:{})};
 };
 paths['/api/' + kind] = { get: {
  summary: 'Danh sách ' + kind,
  description: 'Dữ liệu đang kinh doanh. Bộ lọc kết hợp AND, cận min/max bao gồm. Quota chung 120 lượt/phút/IP.',
  security: [],
  parameters: ps.map(([name, type]) => ({ name, in: 'query', schema: parameterSchema(name, type) })),
  responses: { 200: success(kind, true), ...errors(false) },
 } };
 paths['/api/' + kind + '/{id}'] = { get: {
  summary: 'Chi tiết ' + kind,
  description: 'Trả 404 nếu tài nguyên hoặc tài nguyên cha bị ẩn.',
  security: [],
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, maximum: 2147483647, example: 1 } }],
  responses: { 200: success(kind, false), ...errors(true) },
 } };
}
await save('docs/03-design/api/service-catalog.openapi.json',{openapi:'3.0.3',info:{title:'QLDA-29 Public Service Catalog',version:'1.1.0',description:'Read only. No booking, orders, payment or package activation. DECIMAL trả về chuỗi, giá gói là giá toàn gói.'},servers:[{url:'/'}],paths,components:{schemas}});
console.log('Catalog artifacts generated');
