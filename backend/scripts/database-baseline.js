import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const baselineFile = new URL('../../database/schema/01_web_spa_v3_erd.sql', import.meta.url);
const seedFile = new URL('../../database/seeds/02_service_catalog_seed.sql', import.meta.url);
const expectedFile = new URL('../../database/migrations/v3-structure.json', import.meta.url);
const tableNames = ['ct_donhang', 'danhmuc', 'dichvu', 'donhang', 'faq', 'goilieutrinh', 'hoso',
  'lichhen', 'lichlamviec', 'nhaclich', 'phien_chat', 'thanhtoan', 'tin_nhan', 'user'];
// Support tables kept beside the 14 business tables; they are not part of the V3 ERD comparison.
export const systemTables = ['chatbot_settings', 'chatbot_usage', 'schema_migrations'];

export const checksum = text => createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');
const uncomment = sql => sql.replace(/^\s*--[^\r\n]*/gm, '').trim();

export async function readBaseline() {
  return readFile(baselineFile, 'utf8');
}

export function validateTarget(name) {
  if (name !== 'web_spa_v3' && !/^web_spa_test(?:_[a-z0-9]+)*$/.test(name ?? '')) {
    throw new Error('DB_NAME phải là web_spa_v3 hoặc web_spa_test[_suffix].');
  }
  if (name.length > 54) throw new Error('Tên schema quá dài.');
  return name;
}

export async function useDatabase(connection, name) {
  validateTarget(name);
  await connection.query('USE ??', [name]);
  const [[active]] = await connection.query('SELECT DATABASE() AS name');
  if (active.name !== name) throw new Error('Sai schema đang hoạt động.');
}

export async function createBaseline(connection, name, source) {
  validateTarget(name);
  const sql = uncomment(source);
  const prefix = /CREATE SCHEMA IF NOT EXISTS `web_spa_v3` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;\s*USE `web_spa_v3`;/;
  if (!prefix.test(sql)) throw new Error('Không nhận diện được CREATE SCHEMA/USE của baseline.');
  const body = sql.replace(prefix, '');
  if (/\b(?:USE|CREATE\s+(?:SCHEMA|DATABASE)|DROP|ALTER|TRUNCATE|DELETE|INSERT|UPDATE|REPLACE|RENAME)\b/i.test(body.replace(/ON UPDATE CURRENT_TIMESTAMP/g, ''))
      || /web_spa_v3/i.test(body)) throw new Error('Baseline chứa thao tác hoặc đích ngoài dự kiến.');
  await connection.query('CREATE SCHEMA IF NOT EXISTS ?? DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci', [name]);
  await useDatabase(connection, name);
  await connection.query(body);
}

export async function catalogStatements() {
  const sql = uncomment(await readFile(seedFile, 'utf8'));
  const wrapper = /^USE `web_spa_v3`;\s*START TRANSACTION;\s*([\s\S]+)\s*COMMIT;$/;
  const body = wrapper.exec(sql)?.[1];
  if (!body || !body.trim().split(/;\s*(?:\r?\n|$)/).filter(Boolean).every(statement =>
    /^INSERT INTO (?:danhmuc|dichvu|goilieutrinh)\(/.test(statement) &&
    !/\b(?:USE|DROP|ALTER|DELETE|UPDATE|REPLACE|TRUNCATE|COMMIT|ROLLBACK)\b|web_spa_v3/i.test(statement))) {
    throw new Error('Catalog seed không khớp các lệnh INSERT được duyệt.');
  }
  return body;
}

// Compare MySQL's canonical DDL. Ignore only the next generated ID, which depends on data.
export async function readStructure(connection, name) {
  await useDatabase(connection, name);
  const [tables] = await connection.query('SHOW FULL TABLES');
  const actual = tables.map(row => Object.values(row)).filter(([table]) => !systemTables.includes(table)).sort(([a], [b]) => a.localeCompare(b));
  if (actual.length !== tableNames.length || actual.some(([table, type], i) =>
    table !== tableNames[i] || type !== 'BASE TABLE')) throw new Error('Schema không có đúng 14 bảng nghiệp vụ V3.');
  const result = {};
  for (const table of tableNames) {
    const [[row]] = await connection.query('SHOW CREATE TABLE ??', [table]);
    result[table] = row['Create Table']
      .replace(/\) ENGINE=([^ ]+) AUTO_INCREMENT=\d+ /, ') ENGINE=$1 ')
      // MySQL 9.1 reports ASCII CHECK literals as utf8mb3 even when the
      // V3 baseline declares them utf8mb4. Normalize this metadata-only form.
      .replace(/_utf8mb3(?=')/g, '_utf8mb4');
  }
  return result;
}

export async function verifyBaseline(connection, name) {
  const expected = JSON.parse(await readFile(expectedFile, 'utf8'));
  const actual = await readStructure(connection, name);
  const different = tableNames.filter(table => actual[table] !== expected[table]);
  if (different.length) throw new Error('Khác cấu trúc V3: ' + different.join(', '));
}
