import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import { loadTestConfig, assertTestDatabase } from '../../scripts/test-database.js';
import { createBaseline, readBaseline, useDatabase } from '../../scripts/database-baseline.js';
import { runDatabaseCommand } from '../../scripts/db-version.js';
import { comparePassword } from '../../src/utils/password.js';

test('QLDA-85 bootstrap, adoption, schema checks and repeatable seed', async () => {
  const base = loadTestConfig();
  const prefix = 'web_spa_test_qlda85_' + randomBytes(4).toString('hex');
  const fresh = { ...base, db: { ...base.db, database: prefix + '_new' } };
  const existing = { ...base, db: { ...base.db, database: prefix + '_old' } };
  for (const config of [fresh, existing]) assertTestDatabase(config);
  const name = existing.db.database;
  const connection = await mysql.createConnection({ ...existing.db, database: undefined, multipleStatements: true });
  const password = 'fixture-' + randomBytes(16).toString('hex');
  try {
    await assert.rejects(runDatabaseCommand({ ...base, db: { ...base.db, database: 'web_spa_v3' } }, 'migrate'), /DB chính/);
    assert.equal((await runDatabaseCommand(fresh, 'status')).exists, false);
    assert.equal((await runDatabaseCommand(fresh, 'migrate')).applied, true);
    assert.equal((await runDatabaseCommand(fresh, 'migrate')).applied, false);
    assert.equal((await runDatabaseCommand(fresh, 'status')).tables, 14);

    await createBaseline(connection, name, await readBaseline());
    await connection.execute('INSERT INTO danhmuc(ten_danh_muc) VALUES (?)', ['Danh mục có sẵn']);
    assert.equal((await runDatabaseCommand(existing, 'status')).version, null);
    assert.equal((await runDatabaseCommand(existing, 'migrate')).applied, true);
    const [[original]] = await connection.execute('SELECT COUNT(*) AS n FROM danhmuc WHERE ten_danh_muc=?', ['Danh mục có sẵn']);
    assert.equal(original.n, 1);

    const options = { accounts: true, password };
    await runDatabaseCommand(existing, 'seed', options);
    const [users] = await connection.execute('SELECT user_id, email, role, password_hash FROM `user` ORDER BY email');
    assert.deepEqual(users.map(user => user.role), ['ADMIN', 'CUSTOMER', 'STAFF']);
    for (const user of users) assert.equal(await comparePassword(password, user.password_hash), true);
    const [[service]] = await connection.execute('SELECT dichvu_id FROM dichvu ORDER BY dichvu_id LIMIT 1');
    await connection.execute('UPDATE dichvu SET don_gia=? WHERE dichvu_id=?', ['999999.00', service.dichvu_id]);
    await runDatabaseCommand(existing, 'seed', { ...options, password: password + 'other' });
    assert.deepEqual((await connection.execute('SELECT user_id, email, role, password_hash FROM `user` ORDER BY email'))[0], users);
    for (const [table, expected] of [['danhmuc', 4], ['dichvu', 9], ['goilieutrinh', 6]]) {
      const [[row]] = await connection.query('SELECT COUNT(*) AS n FROM ??', [table]);
      assert.equal(row.n, expected);
    }
    assert.equal((await connection.execute('SELECT don_gia FROM dichvu WHERE dichvu_id=?', [service.dichvu_id]))[0][0].don_gia, '999999.00');

    const id = users[0].user_id;
    await connection.beginTransaction();
    try {
      await assert.rejects(connection.execute('INSERT INTO `user` (email,password_hash,ho_ten) VALUES (?,?,?)', [users[0].email, 'test', 'Fixture']), { code: 'ER_DUP_ENTRY' });
      await assert.rejects(connection.execute("UPDATE `user` SET role='INVALID' WHERE user_id=?", [id]), { code: 'WARN_DATA_TRUNCATED' });
      await connection.execute('INSERT INTO hoso(user_id) VALUES (?)', [id]);
      await assert.rejects(connection.execute('INSERT INTO hoso(user_id) VALUES (?)', [id]), { code: 'ER_DUP_ENTRY' });
      await assert.rejects(connection.execute('INSERT INTO hoso(user_id) VALUES (2147483647)'), { code: 'ER_NO_REFERENCED_ROW_2' });
      await assert.rejects(connection.execute('UPDATE danhmuc SET trang_thai=2 LIMIT 1'), { code: 'ER_CHECK_CONSTRAINT_VIOLATED' });
      await assert.rejects(connection.execute('UPDATE dichvu SET thoi_luong=0 LIMIT 1'), { code: 'ER_CHECK_CONSTRAINT_VIOLATED' });
      await assert.rejects(connection.execute('UPDATE goilieutrinh SET so_buoi=1 LIMIT 1'), { code: 'ER_CHECK_CONSTRAINT_VIOLATED' });
    } finally {
      await connection.rollback();
    }

    await useDatabase(connection, fresh.db.database);
    await connection.query('ALTER TABLE hoso ADD COLUMN qlda85_test_drift INT');
    await assert.rejects(runDatabaseCommand(fresh, 'migrate'), /Khác cấu trúc V3: hoso/);
  } finally {
    await connection.end();
  }
});
