import mysql from 'mysql2/promise';
export function createPool(config) {
  const pool = mysql.createPool({ ...config.db, connectionLimit: 10, timezone: '+07:00', dateStrings: true, multipleStatements: false });
  pool.pool.on('connection', connection => connection.query("SET time_zone = '+07:00'"));
  return pool;
}
export async function runInTransaction(pool, work) {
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
