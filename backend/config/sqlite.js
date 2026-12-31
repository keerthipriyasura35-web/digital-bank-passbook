const path = require('path');
const fs = require('fs');

let sqliteDb = null;

/**
 * Initialize the optional SQLite database for application-level activity logs.
 * Uses Node.js 22+/24 built-in `node:sqlite` (zero native compilation needed).
 *
 * If running on an older Node version where `node:sqlite` is unavailable,
 * the app logs a warning and continues running normally with MongoDB as primary DB.
 */
function initSQLite() {
  if (sqliteDb) return sqliteDb;

  try {
    const { DatabaseSync } = require('node:sqlite');
    const configuredPath = process.env.SQLITE_DB_PATH || './logs/activity_logs.sqlite';
    const dbPath = path.isAbsolute(configuredPath)
      ? configuredPath
      : path.join(__dirname, '..', configuredPath);

    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    sqliteDb = new DatabaseSync(dbPath);

    // Create the activity_logs table (stores audit events, NOT banking transaction copies)
    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        activity_type TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_activity_user_id ON activity_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_activity_created_at ON activity_logs(created_at);
    `);

    console.log(`[SQLite] Activity log database ready at ${dbPath}`);
    return sqliteDb;
  } catch (err) {
    console.warn(`[SQLite] Disabled (could not initialize node:sqlite): ${err.message}`);
    sqliteDb = null;
    return null;
  }
}

function getSQLiteDB() {
  return sqliteDb;
}

function closeSQLite() {
  if (sqliteDb) {
    try {
      sqliteDb.close();
    } catch {
      // Ignore close errors during shutdown
    }
    sqliteDb = null;
  }
}

module.exports = {
  initSQLite,
  getSQLiteDB,
  closeSQLite,
};
