import { readFile } from 'node:fs/promises';
import { hostname } from 'node:os';
import mysql from 'mysql2/promise';
import { catalogStatements, checksum, createBaseline, readBaseline, systemTables, useDatabase, validateTarget, verifyBaseline } from './database-baseline.js';
import { seedBookingTestFixtures, seedLocalBookingDemo } from './seed-local-booking-demo.js';
import { bookingTestAccounts, localAccounts as localAccountFixtures, localBookingAccounts, seedTestAccounts, validateFixturePassword } from './seed-test-accounts.js';

const baselineVersion = '001-v3-baseline';

async function tablesIn(connection, schema) {
  const [rows] = await connection.execute('SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=?', [schema]);
  return rows.map(row => row.name);
}

async function readLedger(connection, schema, tables) {
  if (!tables.includes('schema_migrations')) return [];
  return (await connection.query('SELECT version, checksum FROM ??.schema_migrations ORDER BY version', [schema]))[0];
}

export async function runDatabaseCommand(config, command, { allowMain = false, accounts = false, booking = false, localAccounts = false, localSeedEnabled = false, password } = {}) {
  if (!['status', 'migrate', 'seed', 'setup-local'].includes(command)) throw new Error('Lệnh DB không hợp lệ.');
  const name = validateTarget(config.db.database);
  const test = config.nodeEnv === 'test';
  if (test && name === 'web_spa_v3') throw new Error('Chế độ test không được kết nối DB chính.');
  if (booking && (command !== 'seed' || !test || accounts || localAccounts || allowMain || config.mailMode !== 'disabled')) {
    throw new Error('Seed đặt lịch yêu cầu seed --test --booking và MAIL_MODE=disabled.');
  }
  const localSetup = command === 'setup-local';
  const localFixtures = localAccounts || localSetup;
  if (localFixtures) {
    const loopback = ['localhost', '127.0.0.1', '::1'].includes(config.db.host);
    if ((command !== 'seed' && !localSetup) || accounts || !localSeedEnabled ||
        config.nodeEnv !== 'development' || name !== 'web_spa_v3' || !loopback) {
      throw new Error('Seed local yêu cầu development, MySQL loopback, web_spa_v3 và ALLOW_LOCAL_ACCOUNT_SEED=true.');
    }
    if (config.mailMode !== 'disabled') {
      throw new Error('Seed tài khoản mẫu local yêu cầu MAIL_MODE=disabled.');
    }
    validateFixturePassword(password, 'LOCAL_ACCOUNT_SEED_PASSWORD', '.env');
  }
  if (command !== 'status' && name === 'web_spa_v3' && !allowMain && !localFixtures) {
    throw new Error('Thao tác DB chính yêu cầu --allow-main.');
  }
  if (command === 'seed' && ((name === 'web_spa_v3' && !localFixtures) || config.nodeEnv === 'production')) {
    throw new Error('Chỉ seed dữ liệu demo trên schema test/dev riêng.');
  }
  if (accounts || booking) validateFixturePassword(password);

  // Older checkouts kept the support tables in a second schema. It is only read here, never changed or dropped.
  const legacy = name + '_meta';
  const lock = 'qlda85:' + name;
  const connection = await mysql.createConnection({ ...config.db, database: undefined, multipleStatements: true });
  try {
    if (localFixtures) {
      const [[server]] = await connection.query('SELECT @@hostname AS hostname');
      if (server.hostname.toLowerCase() !== hostname().toLowerCase()) {
        throw new Error('MySQL không chạy trực tiếp trên máy này.');
      }
    }
    const [[{ acquired }]] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [lock]);
    if (acquired !== 1) throw new Error('Đang có tiến trình migration/seed khác.');
    const sql = await readBaseline();
    const hash = checksum(sql);
    const [schemas] = await connection.execute('SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?', [name]);
    const allTables = await tablesIn(connection, name);
    const tables = allTables.filter(table => !systemTables.includes(table));
    const legacyTables = await tablesIn(connection, legacy);
    const ledger = await readLedger(connection, name, allTables);
    const legacyLedger = await readLedger(connection, legacy, legacyTables);
    const applied = !ledger.length && !legacyLedger.length;
    if ([...ledger, ...legacyLedger].some(row => row.version !== baselineVersion || row.checksum !== hash)) {
      throw new Error('Lịch sử phiên bản hoặc checksum không khớp baseline.');
    }
    if (!tables.length && !applied) throw new Error('Có lịch sử migration nhưng mất bảng nghiệp vụ.');
    if (!tables.length && (command === 'migrate' || localSetup)) await createBaseline(connection, name, sql);
    else if (!tables.length && command === 'status') return { schema: name, exists: Boolean(schemas.length), version: null, tables: 0 };
    await verifyBaseline(connection, name);

    if (command === 'status') return { schema: name, version: ledger[0]?.version ?? null, tables: 14 };
    if (command === 'migrate' || localSetup) {
      // INSERT IGNORE keeps rows already in the main schema, so rerunning never restores old values.
      const copyLegacy = async table => {
        if (legacyTables.includes(table)) await connection.query('INSERT IGNORE INTO ??.?? SELECT * FROM ??.??', [name, table, legacy, table]);
      };
      if (!ledger.length) {
        await connection.query(`CREATE TABLE IF NOT EXISTS ??.schema_migrations (
          version VARCHAR(80) PRIMARY KEY,
          checksum CHAR(64) NOT NULL,
          applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`, [name]);
        await copyLegacy('schema_migrations');
        await connection.query('INSERT IGNORE INTO ??.schema_migrations (version, checksum) VALUES (?, ?)', [name, baselineVersion, hash]);
      }
      const chatbotSql = await readFile(new URL('../../database/migrations/002-chatbot-meta.sql', import.meta.url), 'utf8');
      for (const statement of chatbotSql.split(';').map(part => part.trim()).filter(Boolean)) {
        await connection.query(statement, [name]);
        const created = /^CREATE TABLE IF NOT EXISTS \?\?\.(\w+)/.exec(statement)?.[1];
        if (created) await copyLegacy(created);
      }
      if (!localSetup) return { schema: name, version: baselineVersion, applied, tables: 14 };
    }

    if (!ledger.length && !localSetup) throw new Error('Chạy db:migrate trước khi seed.');
    await useDatabase(connection, name);
    let bookingFixture;
    await connection.beginTransaction();
    try {
      if (localFixtures) {
        await seedTestAccounts(connection, password, {
          skipExisting: true,
          entries: localSetup ? localBookingAccounts : localAccountFixtures,
        });
      } else if (booking) {
        await seedTestAccounts(connection, password, { skipExisting: true, entries: bookingTestAccounts });
      } else if (accounts) {
        await seedTestAccounts(connection, password);
      }
      if (!localAccounts) await connection.query(await catalogStatements());
      if (localSetup) bookingFixture = await seedLocalBookingDemo(connection);
      if (booking) bookingFixture = await seedBookingTestFixtures(connection);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    }
    if (localSetup) {
      return { schema: name, version: baselineVersion, applied, catalog: 'DEMO29', ...bookingFixture };
    }
    if (booking) return { schema: name, catalog: 'DEMO29', accounts: true, ...bookingFixture };
    if (localAccounts) return { schema: name, localAccounts: true };
    return { schema: name, catalog: 'DEMO29', accounts };
  } finally {
    // Closing the session releases the named lock, even after an error.
    await connection.end();
  }
}
