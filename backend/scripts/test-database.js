import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { loadEnv } from '../src/config/env.js';
export function assertTestDatabase(config) {
  if (config.nodeEnv !== 'test' || !/^web_spa_test(?:_[a-z0-9]+)*$/.test(config.db.database)) throw new Error('Từ chối thao tác: NODE_ENV=test và DB_NAME=web_spa_test[_suffix] là bắt buộc');
}
export async function setupTestDatabase(config) {
  assertTestDatabase(config);
  const source = (await readFile(new URL('../../database/schema/01_web_spa_v3_erd.sql', import.meta.url), 'utf8')).replace(/^\s*--.*$/gm, '');
  if (/\bDROP\s+(TABLE|SCHEMA|DATABASE)\b/i.test(source)) throw new Error('Schema có thao tác DROP, từ chối khởi tạo');
  const name = config.db.database;
  const sql = source.replaceAll('`web_spa_v3`', `\`${name}\``);
  if (/`web_spa_v3`/.test(sql)) throw new Error('Unsafe schema reference');
  const connection = await mysql.createConnection({ ...config.db, database: undefined, multipleStatements: true });
  try {
    await connection.query(sql);
    const [[row]] = await connection.query('SELECT DATABASE() AS name');
    if (row.name !== name) throw new Error('Unexpected active database');
  } finally { await connection.end(); }
}
export const loadTestConfig = () => {
  const config = loadEnv(true);
  assertTestDatabase(config);
  return config;
};
