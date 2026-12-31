const { getSQLiteDB } = require('../config/sqlite');

/**
 * Application-level activity log stored in SQLite.
 *
 * NOTE: Banking transactions (deposits/withdrawals) are stored ONLY in MongoDB.
 * SQLite stores lightweight user activity events such as LOGIN, REGISTER,
 * PROFILE_UPDATE, STATEMENT_DOWNLOAD, etc.
 */

function recordActivity({ userId, activityType, description }) {
  try {
    const db = getSQLiteDB();
    if (!db) return null;

    const stmt = db.prepare(`
      INSERT INTO activity_logs (user_id, activity_type, description, created_at)
      VALUES (?, ?, ?, ?)
    `);

    const createdAt = new Date().toISOString();
    const result = stmt.run(String(userId), String(activityType), String(description), createdAt);
    return {
      id: Number(result.lastInsertRowid),
      userId: String(userId),
      activityType,
      description,
      createdAt,
    };
  } catch (err) {
    // Activity logging should never break a core banking flow
    console.warn(`[SQLite] Failed to record activity: ${err.message}`);
    return null;
  }
}

function getUserActivities(userId, limit = 15) {
  try {
    const db = getSQLiteDB();
    if (!db) return [];

    const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 50);
    const stmt = db.prepare(`
      SELECT id, user_id AS userId, activity_type AS activityType, description, created_at AS createdAt
      FROM activity_logs
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT ?
    `);

    return stmt.all(String(userId), safeLimit);
  } catch (err) {
    console.warn(`[SQLite] Failed to fetch activities: ${err.message}`);
    return [];
  }
}

module.exports = {
  recordActivity,
  getUserActivities,
};
