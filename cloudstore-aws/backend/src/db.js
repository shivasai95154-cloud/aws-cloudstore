const mysql = require("mysql2/promise");
const config = require("./config");

const common = {
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.name,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  enableKeepAlive: true
};

// All mutations go to primary. Read-only queries use the replica endpoint.
const primaryPool = mysql.createPool({ ...common, host: config.db.primaryHost });
const readPool = mysql.createPool({ ...common, host: config.db.readHost });

async function testDatabases() {
  await primaryPool.query("SELECT 1");
  await readPool.query("SELECT 1");
}

module.exports = { primaryPool, readPool, testDatabases };
