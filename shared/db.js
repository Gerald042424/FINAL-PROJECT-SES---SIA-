const mysql = require('mysql2/promise');

function createPool(prefix) {
  return mysql.createPool({
    host: process.env[`${prefix}_DB_HOST`] || 'localhost',
    user: process.env[`${prefix}_DB_USER`] || 'root',
    password: process.env[`${prefix}_DB_PASSWORD`] || '',
    database: process.env[`${prefix}_DB_NAME`],
    waitForConnections: true,
    connectionLimit: 10
  });
}

module.exports = { createPool };
