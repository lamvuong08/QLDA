import { setupTestDatabase, loadTestConfig } from './test-database.js';
try { const config = loadTestConfig(); await setupTestDatabase(config); console.log(`Đã khởi tạo schema test ${config.db.database}; không xóa dữ liệu.`); }
catch (error) { console.error(error.code ?? error.message); process.exitCode = 1; }
