import mysql from 'mysql2/promise';
import { env } from './env.js';

// DATETIME luu gio Viet Nam (+07:00): ca driver lan session MySQL phai dung cung mui gio.
const VIETNAM_TIME_ZONE = '+07:00';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  timezone: VIETNAM_TIME_ZONE,
  decimalNumbers: true, // DECIMAL tra ve number thay vi string
  connectionLimit: 10,
});

pool.pool.on('connection', (connection) => {
  connection.query(`SET time_zone = '${VIETNAM_TIME_ZONE}'`);
});

/**
 * Chay `work(connection)` trong mot transaction: tu commit khi xong, tu rollback khi loi.
 */
export async function runInTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
