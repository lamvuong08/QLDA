import { authModeErrors, errorResponses } from './openapi-errors.js';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const root = new URL('../../', import.meta.url);
async function save(path, value) { const url = new URL(path, root); await mkdir(new URL('.', url), { recursive: true }); await writeFile(url, JSON.stringify(value, null, 2) + '\n'); }
const ev = (listen, lines) => ({ listen, script: { type: 'text/javascript', exec: lines } });
function req(name, method, path, body, status, extra = [], options = {}) {
  return {
    name,
    request: {
      method, url: '{{base_url}}' + path,
      description: `${options.description ?? name}. Expected HTTP ${status}. Chỉ dùng dữ liệu thử nghiệm.`,
      header: [...(body ? [{ key: 'Content-Type', value: 'application/json' }] : []), ...(options.cookie ? [{ key: 'Origin', value: options.origin ?? '{{frontend_origin}}' }, { key: 'X-Auth-Mode', value: 'cookie' }, ...(!['GET','HEAD'].includes(method) && options.csrf !== false ? [{ key: 'X-CSRF-Token', value: options.csrfToken ?? '{{csrf_token}}' }] : [])] : []), ...(options.headers ?? [])],
      auth: options.cookie || options.public ? { type: 'noauth' } : options.badToken ? { type: 'bearer', bearer: [{ key: 'token', value: 'invalid-token', type: 'string' }] } : { type: 'bearer', bearer: [{ key: 'token', value: '{{access_token}}', type: 'string' }] },
      ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } } : {}),
    },
    event: [
      ...(options.pre ? [ev('prerequest', options.pre)] : []),
      ev('test', [
        `pm.test('HTTP ${status}', () => pm.response.to.have.status(${status}));`,
        'const json = pm.response.json();',
        `pm.test('Response format', () => { pm.expect(json.success).to.eql(${status < 400}); pm.expect(json.message).to.be.a('string'); pm.expect(json).to.have.property('data'); });`,
        "pm.test('No sensitive DB fields', () => { const text = JSON.stringify(json); ['password_hash','reset_token_hash','reset_token_expires_at','sqlMessage'].forEach(key => pm.expect(text).not.to.include(JSON.stringify(key))); });",
        ...(options.cookie ? ["pm.test('No JWT in cookie response', () => { pm.expect(json.data || {}).not.to.have.property('access_token'); pm.expect(json.data || {}).not.to.have.property('token_type'); });"] : []),
        ...extra,
      ]),
    ],
  };
}
const register = { email: '{{email}}', ho_ten: 'QLDA28 Postman Test', sdt: '0901234567', password: '{{account_password}}' };
const login = { email: '{{email}}', password: '{{account_password}}' };
const saveToken = ["pm.test('Access token', () => pm.expect(json.data.access_token).to.be.a('string'));", 'pm.environment.set("access_token", json.data.access_token);'];
const main = [
  { name: 'Register', item: [
    req('01 Register unique customer', 'POST', '/api/auth/register', register, 201, ["pm.test('Customer defaults', () => { pm.expect(json.data.role).to.eql('CUSTOMER'); pm.expect(json.data.trang_thai).to.eql(1); });"], { public: true, pre: ["pm.environment.set('email', 'qlda28-postman-' + Date.now() + '-' + pm.variables.replaceIn('{{$guid}}') + '@example.test');", "pm.environment.set('account_password', 'PostmanTestPassword123!');", "pm.environment.set('replacement_password', 'PostmanReplacement123!');", "pm.environment.unset('access_token');", "pm.environment.unset('reset_token');"] }),
    req('02 Duplicate email', 'POST', '/api/auth/register', register, 409, [], { public: true }),
    req('03 Reject self ADMIN', 'POST', '/api/auth/register', { ...register, role: 'ADMIN' }, 400, [], { public: true }),
    req('04 Reject self STAFF', 'POST', '/api/auth/register', { ...register, role: 'STAFF' }, 400, [], { public: true }),
  ] },
  { name: 'Login', item: [
    req('05 Login', 'POST', '/api/auth/login', login, 200, saveToken, { public: true }),
    req('06 Wrong password', 'POST', '/api/auth/login', { ...login, password: 'wrong' }, 401, [], { public: true }),
  ] },
  { name: 'Authentication', item: [
    req('07 My profile', 'GET', '/api/users/me', null, 200, ["pm.test('Own email', () => pm.expect(json.data.email).to.eql(pm.environment.get('email')));"]),
    req('08 Missing token', 'GET', '/api/users/me', null, 401, [], { public: true }),
    req('09 Invalid token', 'GET', '/api/users/me', null, 401, [], { badToken: true }),
  ] },
  { name: 'User Profile', item: [
    req('10 Update account and profile', 'PATCH', '/api/users/me', { ho_ten: 'Updated Postman', ngay_sinh: '2000-01-01', gioi_tinh: 'KHONG_TIET_LO', dia_chi: 'Test address' }, 200, ["pm.test('Updated fields', () => { pm.expect(json.data.ho_ten).to.eql('Updated Postman'); pm.expect(json.data.hoso.ngay_sinh).to.eql('2000-01-01'); });"]),
    req('11 Prevent privilege change', 'PATCH', '/api/users/me', { role: 'ADMIN' }, 400),
  ] },
  { name: 'Change Password', item: [
    req('12 Wrong current password', 'PATCH', '/api/users/me/password', { current_password: 'wrong', new_password: '{{replacement_password}}' }, 401),
    req('13 Change password', 'PATCH', '/api/users/me/password', { current_password: '{{account_password}}', new_password: '{{replacement_password}}' }, 200),
    req('14 Old password rejected', 'POST', '/api/auth/login', login, 401, [], { public: true }),
    req('15 Login new password', 'POST', '/api/auth/login', { email: '{{email}}', password: '{{replacement_password}}' }, 200, [...saveToken, "pm.environment.set('account_password', pm.environment.get('replacement_password'));"], { public: true }),
  ] },
  { name: 'Validation and Security', item: [
    req('16 Missing required fields', 'POST', '/api/auth/register', {}, 400, [], { public: true }),
    req('17 Invalid date', 'PATCH', '/api/users/me', { ngay_sinh: '2024-02-30' }, 400),
    req('18 SQL injection rejected in email', 'POST', '/api/auth/login', { email: "' OR 1=1 --", password: 'TestPassword123!' }, 400, [], { public: true }),
  ] },
];
const registrationChecks = [
  ['Missing phone', { sdt: undefined }, 400],
  ['Invalid mobile prefix', { sdt: '0201234567' }, 400],
  ['Normalize +84', { sdt: '+84 (901) 234-567' }, 201],
  ['Invalid email', { email: 'not-an-email' }, 400],
  ['Short password', { password: '1234567' }, 400],
  ['ASCII 72 bytes', { password: 'a'.repeat(72) }, 201],
  ['ASCII 73 bytes', { password: 'a'.repeat(73) }, 400],
  ['Vietnamese 72 bytes', { password: 'ắ'.repeat(24) }, 201],
  ['Vietnamese 75 bytes', { password: 'ắ'.repeat(25) }, 400],
  ['Whitespace-only password', { password: '        ' }, 400],
  ['Password spaces preserved', { password: ' Mật khẩu123! ' }, 201],
  ['Confirmation field rejected', { confirmPassword: 'PostmanTestPassword123!' }, 400],
].map(([name, changes, status]) => req(name, 'POST', '/api/auth/register', {
  ...register, email: 'qlda12-postman-{{$guid}}@example.test', password: 'PostmanTestPassword123!', ...changes,
}, status, status === 201
  ? ["pm.test('Normalized mobile and defaults', () => { pm.expect(json.data.sdt).to.eql('0901234567'); pm.expect(json.data.role).to.eql('CUSTOMER'); pm.expect(json.data.trang_thai).to.eql(1); });"]
  : ["pm.test('Validation code', () => pm.expect(json.code).to.eql('VALIDATION_ERROR'));"], { public: true }));
const saveCsrf = ["pm.environment.set('csrf_token', json.data.csrf_token); pm.test('Signed CSRF token', () => pm.expect(json.data.csrf_token).to.be.a('string')); "];
const cookieLogin = role => req(`Cookie login ${role}`, 'POST', '/api/auth/login', { email: `qlda28-fixture-${role.toLowerCase()}@example.test`, password: '{{fixture_password}}' }, 200, [
  `pm.test('Role ${role}', () => pm.expect(json.data.user.role).to.eql('${role}'));`,
  "pm.test('HttpOnly Strict session cookie', () => { const entries=pm.response.headers.all().filter(h=>h.key.toLowerCase()==='set-cookie'); pm.expect(entries.some(h=>/spa_access=/.test(h.value)&&/HttpOnly/i.test(h.value)&&/SameSite=Strict/i.test(h.value))).to.eql(true); });",
], { cookie: true });
const cookieRoles = ['CUSTOMER','STAFF','ADMIN'].map(role => ({ name: role, item: [
  req('Bootstrap CSRF', 'GET', '/api/auth/csrf', null, 200, saveCsrf, { cookie: true }),
  cookieLogin(role),
  req('Restore real identity', 'GET', '/api/users/me', null, 200, [`pm.test('Current role', () => pm.expect(json.data.role).to.eql('${role}'));`], { cookie: true }),
  req('Staff workspace', 'GET', '/api/auth/workspaces/staff', null, role === 'STAFF' ? 200 : 403, [], { cookie: true }),
  req('Admin workspace', 'GET', '/api/auth/workspaces/admin', null, role === 'ADMIN' ? 200 : 403, [], { cookie: true }),
  req('Logout without CSRF denied', 'POST', '/api/auth/logout', {}, 403, ["pm.test('CSRF denial', () => pm.expect(json.code).to.eql('CSRF_INVALID'));"], { cookie: true, csrf: false }),
  req('Refresh session-bound CSRF', 'GET', '/api/auth/csrf', null, 200, saveCsrf, { cookie: true }),
  req('Logout clears browser cookies', 'POST', '/api/auth/logout', {}, 200, [], { cookie: true }),
  req('Logged-out identity denied', 'GET', '/api/users/me', null, 401, [], { cookie: true }),
] }));
const cookieDefense = [
  req('Login without CSRF denied', 'POST', '/api/auth/login', { email:'qlda28-fixture-customer@example.test',password:'{{fixture_password}}' }, 403, [], { cookie: true, csrf: false }),
  req('Bootstrap anonymous CSRF', 'GET', '/api/auth/csrf', null, 200, [...saveCsrf,"pm.environment.set('prelogin_csrf', json.data.csrf_token);"], { cookie: true }),
  req('Cross-origin login denied', 'POST', '/api/auth/login', { email:'qlda28-fixture-customer@example.test',password:'{{fixture_password}}' }, 403, ["pm.test('Origin denial', () => pm.expect(json.code).to.eql('CSRF_ORIGIN'));"], { cookie: true, origin:'https://evil.example.test' }),
  cookieLogin('CUSTOMER'),
  req('Cookie plus Bearer rejected', 'GET', '/api/users/me', null, 400, ["pm.test('Ambiguous credentials', () => pm.expect(json.code).to.eql('AMBIGUOUS_AUTH'));"], { cookie: true, headers:[{key:'Authorization',value:'Bearer deliberately-invalid'}] }),
  req('Prelogin CSRF replay denied', 'POST', '/api/auth/logout', {}, 403, ["pm.test('Rotated CSRF', () => pm.expect(json.code).to.eql('CSRF_INVALID'));"], { cookie: true, csrfToken:'{{prelogin_csrf}}' }),
  req('Bootstrap current CSRF', 'GET', '/api/auth/csrf', null, 200, saveCsrf, { cookie: true }),
  req('Final logout', 'POST', '/api/auth/logout', {}, 200, [], { cookie: true }),
  req('No session after logout', 'GET', '/api/users/me', null, 401, [], { cookie: true }),
];
const fixtureLogin = role => req(`Login fixture ${role}`, 'POST', '/api/auth/login', { email: `qlda28-fixture-${role.toLowerCase()}@example.test`, password: '{{fixture_password}}' }, 200, [...saveToken, `pm.test('Current ${role} role', () => pm.expect(json.data.user.role).to.eql('${role}'));`], { public: true });
await save('tests/postman/Account_API.postman_collection.json', {
  info: { name: 'QLDA-28 Account API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json', description: 'Run ONLY 01 Main flow first (18 requests). QLDA-12 registration requires a mobile phone, normalized to 03/05/07/08/09 plus 8 digits. Group 05 has 12 independent validation checks. Other optional groups require fixtures/SMTP. QLDA-13 groups 06/07 require test role fixtures and fixture_password; real workspace endpoints enforce STAFF/ADMIN independently. Run cookie groups after Bearer groups or clear the Postman cookie jar first.' },
  variable: [{ key: 'frontend_origin', value: 'http://localhost:5173' }],
  item: [
    { name: '01 Main flow', item: main },
    { name: '06 QLDA-13 Cookie roles - test fixtures', item: cookieRoles },
    { name: '07 QLDA-13 Cookie CSRF defenses - test fixtures', item: cookieDefense },
    { name: '05 QLDA-12 Registration validation', description: '12 registration-only checks, independent GUID emails. Default limiter: 20 registrations/IP/15 minutes; wait or restart the local test server between repeated runs.', item: registrationChecks },
    { name: '02 Authorization - isolated fixtures only', description: 'Prepare fixtures:test in test DB. Set fixture_password locally. These requests verify issued/current roles; restricted route 403 tests are automated only.', item: ['CUSTOMER', 'STAFF', 'ADMIN'].flatMap(role => [fixtureLogin(role), req(`Read own ${role} profile`, 'GET', '/api/users/me', null, 200, [`pm.test('Live role', () => pm.expect(json.data.role).to.eql('${role}'));`])]) },
    { name: '03 Forgot Password - SMTP required', item: [
      req('Request reset email', 'POST', '/api/auth/forgot-password', { email: '{{email}}' }, 200, [], { public: true, description: 'Configure SMTP first. Read email in local mailbox, copy token into local reset_token variable. Response does not promise delivery.' }),
      req('Unknown email same response', 'POST', '/api/auth/forgot-password', { email: 'missing-{{$guid}}@example.test' }, 200, [], { public: true }),
    ] },
    { name: '04 Reset Password - manual email token', item: [
      req('Reset with emailed token', 'POST', '/api/auth/reset-password', { token: '{{reset_token}}', password: 'PostmanResetPassword123!' }, 200, [], { public: true }),
      req('Reused token rejected', 'POST', '/api/auth/reset-password', { token: '{{reset_token}}', password: 'PostmanResetPassword123!' }, 400, [], { public: true }),
      req('Login after reset', 'POST', '/api/auth/login', { email: '{{email}}', password: 'PostmanResetPassword123!' }, 200, [...saveToken, "pm.environment.set('account_password', 'PostmanResetPassword123!');"], { public: true }),
    ] },
  ].sort((a,b) => a.name.localeCompare(b.name)),
});
// Preserve existing catalog variables and all local environment values.
try { await readFile(new URL('tests/postman/Local.postman_environment.json', root)); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  await save('tests/postman/Local.postman_environment.json', {
  name: 'QLDA28 Local', _postman_variable_scope: 'environment',
  values: Object.entries({ base_url: 'http://localhost:5000', email: '', account_password: '', replacement_password: '', access_token: '', reset_token: '', fixture_password: '' }).map(([key, value]) => ({ key, value, enabled: true, type: /password|token/.test(key) ? 'secret' : 'default' })),
});

}

const string = (maxLength, extra = {}) => ({ type: 'string', ...(maxLength ? { maxLength } : {}), ...extra });
const object = (properties, required = []) => ({ type: 'object', additionalProperties: false, properties, ...(required.length ? { required } : {}) });
const password = string(undefined, { minLength: 8, description: '8+ Unicode characters, at most 72 UTF-8 bytes. No trimming or normalization.' });
const email = string(254, { format: 'email', example: 'customer@example.test' });
const nullable = s => ({ ...s, nullable: true });
const profileFields = { ho_ten: string(100, { minLength: 1 }), sdt: nullable(string(20, { pattern: '^\\+?[0-9]{9,15}$' })), avatar: nullable(string(500, { format: 'uri', pattern: '^https?://' })), ngay_sinh: nullable(string(undefined, { format: 'date', description: 'Real date, 1000-01-01 through today in Vietnam' })), gioi_tinh: nullable({ type: 'string', enum: ['NAM','NU','KHAC','KHONG_TIET_LO'] }), dia_chi: nullable(string(255)), loai_da: nullable(string(50)), ghi_chu_suc_khoe: nullable(string(2000)) };
const inputSchemas = {
  Register: object({ email, password: { ...password, description: password.description + ' Registration rejects whitespace-only passwords.' }, ho_ten: string(100, { minLength: 1, example: 'Khách mẫu' }), sdt: string(undefined, { minLength: 1, example: '+84 (901) 234-567', description: 'Required mobile. Remove spaces, parentheses, dots and hyphens, replace leading +84 with 0, then require ^0[35789][0-9]{8}$. Persist the normalized 10 digits. No uniqueness or OTP.' }) }, ['email','password','ho_ten','sdt']),
  Logout: object({}),
  Login: object({ email, password: string(undefined, { minLength: 1, description: 'At most 72 UTF-8 bytes' }) }, ['email','password']),
  Forgot: object({ email }, ['email']), Reset: object({ token: string(64, { pattern: '^[a-f0-9]{64}$' }), password }, ['token','password']),
  ProfilePatch: { ...object(profileFields), minProperties: 1 },
  ChangePassword: object({ current_password: string(undefined, { minLength: 1 }), new_password: password }, ['current_password','new_password']),
};
const response = (description, ref) => ({ description, content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } } });
const originHeader = {
  in: 'header', name: 'Origin', schema: { type: 'string' },
  description: 'Origin chính xác của frontend. Trình duyệt tự gửi header.',
};
const csrfHeader = {
  in: 'header', name: 'X-CSRF-Token', schema: { type: 'string' },
  description: 'Bắt buộc với cookie mode. Lấy từ GET /api/auth/csrf cùng phiên và gửi lại cookie CSRF.',
};
const modeHeader = {
  in: 'header', name: 'X-Auth-Mode', schema: { type: 'string', enum: ['cookie', 'bearer'] },
  description: 'Website dùng cookie. Client Bearer đăng nhập không gửi Origin và không kèm cookie xác thực.',
};
function operation(summary, input, output, options = {}) {
  const { authenticated, created, limited, invalid = [], forbidden = [], unavailable } = options;
  const write = Boolean(input);
  const badRequest = [...authModeErrors, ...invalid];
  if (write && input !== 'Logout') badRequest.push('VALIDATION_ERROR');
  if (write) badRequest.push('INVALID_JSON');
  const denial = [...(write ? ['CSRF_ORIGIN', 'CSRF_INVALID'] : []), ...forbidden];
  return {
    summary,
    tags: [authenticated ? 'Users' : 'Auth'],
    security: authenticated ? [{ bearerAuth: [] }, { cookieAuth: [] }] : [],
    ...(write ? {
      parameters: [modeHeader, originHeader, csrfHeader],
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/' + input } } } },
    } : {}),
    responses: {
      [created ? '201' : '200']: response('Thành công', output),
      ...errorResponses({
        400: badRequest,
        ...(authenticated || input === 'Login' ? { 401: ['UNAUTHORIZED'] } : {}),
        ...(denial.length ? { 403: denial } : {}),
        ...(created ? { 409: ['DUPLICATE_EMAIL'] } : {}),
        ...(write ? { 413: ['BODY_TOO_LARGE'], 415: ['JSON_REQUIRED'] } : {}),
        ...(limited ? { 429: ['RATE_LIMITED'] } : {}),
        500: ['INTERNAL_ERROR'],
        ...(unavailable ? { 503: ['MAIL_UNAVAILABLE'] } : {}),
      }),
    },
  };
}
const user = object({ user_id: { type: 'integer' }, email, ho_ten: string(100), sdt: nullable(string(20)), avatar: nullable(string(500)), role: { type: 'string', enum: ['CUSTOMER','STAFF','ADMIN'] }, trang_thai: { type: 'integer', enum: [0,1] }, ngay_tao: string(), ngay_cap_nhat: string() });
const envelope = data => object({ success: { type: 'boolean', enum: [true] }, message: string(), data }, ['success','message','data']);
await save('docs/03-design/api/account.openapi.json', {
  openapi: '3.0.3', info: { title: 'QLDA-28 Account API', version: '2.1.0', description: 'Database V3, WBS 1.5.3.2 / 1.5.3.3. JWT HS256, current account status/role read from DB. QLDA-13 browser mode uses HttpOnly Strict cookies with signed JWT-bound CSRF and exact Origin on every unsafe cookie request; no JWT in browser JSON. Cookie plus Authorization is rejected (400). Non-browser Bearer login remains compatible. Logout clears cookies but does not revoke copied JWTs. Password changes DO NOT revoke existing JWTs; they expire after configured lifetime. All user responses are allowlisted.' },
  servers: [{ url: '/' }],
  paths: {
    '/api/auth/register': { post: operation('Đăng ký CUSTOMER', 'Register', 'UserResponse', { created: true, limited: true }) },
    '/api/auth/login': { post: operation('Đăng nhập: cookie website / Bearer client không Origin', 'Login', 'LoginResponse', {
      limited: true, invalid: ['COOKIE_MODE_REQUIRED'],
    }) },
    '/api/auth/csrf': { get: { ...operation('Lấy CSRF đã ký, yêu cầu Origin tin cậy', null, 'CsrfResponse', {
      forbidden: ['CSRF_ORIGIN'],
    }), parameters: [{ ...originHeader, required: true }] } },
    '/api/auth/logout': { post: operation('Xóa hai cookie; CSRF/Origin bắt buộc trong cookie mode; không thu hồi JWT đã sao chép', 'Logout', 'EmptyResponse') },
    '/api/auth/workspaces/staff': { get: operation('Thông tin tài khoản khu vực STAFF; ADMIN không được kế thừa', null, 'ProfileResponse', { authenticated: true, forbidden: ['FORBIDDEN'] }) },
    '/api/auth/workspaces/admin': { get: operation('Thông tin tài khoản khu vực ADMIN', null, 'ProfileResponse', { authenticated: true, forbidden: ['FORBIDDEN'] }) },
    '/api/auth/forgot-password': { post: operation('Tiếp nhận yêu cầu khôi phục; không bảo đảm đã gửi mail', 'Forgot', 'EmptyResponse', { limited: true, unavailable: true }) },
    '/api/auth/reset-password': { post: operation('Reset token một lần, mặc định 15 phút', 'Reset', 'EmptyResponse', { limited: true, invalid: ['INVALID_RESET_TOKEN'] }) },
    '/api/users/me': { get: operation('Hồ sơ hiện tại; hoso=null nếu chưa có', null, 'ProfileResponse', { authenticated: true }), patch: operation('Cập nhật allowlist; không sửa email/role/status', 'ProfilePatch', 'ProfileResponse', { authenticated: true }) },
    '/api/users/me/password': { patch: operation('Đổi mật khẩu và hủy reset token', 'ChangePassword', 'EmptyResponse', { authenticated: true, limited: true }) },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, cookieAuth: { type:'apiKey', in:'cookie', name:'spa_access', description:'Development/test cookie. Production uses __Host-spa_access with Secure. No Domain, Path=/, HttpOnly, SameSite=Strict; expiry follows JWT.' } }, schemas: {
    ...inputSchemas, User: user,
    UserResponse: envelope({ $ref: '#/components/schemas/User' }),
    CsrfResponse: envelope(object({ csrf_token: string() }, ['csrf_token'])),
    CookieLoginResponse: envelope(object({ user: { $ref: '#/components/schemas/User' } }, ['user'])),
    LoginResponse: { oneOf: [{ $ref:'#/components/schemas/CookieLoginResponse' }, { $ref:'#/components/schemas/BearerLoginResponse' }] },
    BearerLoginResponse: envelope(object({ access_token: string(), token_type: { type: 'string', enum: ['Bearer'] }, user: { $ref: '#/components/schemas/User' } }, ['access_token','token_type','user'])),
    ProfileResponse: envelope(object({ ...user.properties, hoso: nullable(object({ hoso_id: { type: 'integer' }, ...Object.fromEntries(Object.entries(profileFields).filter(([k]) => !['ho_ten','sdt','avatar'].includes(k))), ngay_cap_nhat: string() })) })),
    EmptyResponse: envelope({ type: 'object', nullable: true, description: 'null' }),
    Error: object({ success: { type: 'boolean', enum: [false] }, data: { type: 'object', nullable: true }, message: string(), code: string() }, ['success','data','message','code']),
  } },
});
console.log('Generated account OpenAPI and Postman collection; preserved any existing environment.');
