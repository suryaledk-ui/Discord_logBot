const Database = require('sqlite3').Database;
const path = require('path');

const dbPath = path.join(__dirname, '../../data/logbot.db');

const db = new Database(dbPath, (err) => {
    if (err) {
        console.error('[Database] Error opening database:', err.message);
    } else {
        console.log('[Database] Connected successfully');
        initializeDatabase();
    }
});

function runQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve({ id: this.lastID, changes: this.changes });
        });
    });
}

function getAll(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
}

function getOne(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

async function initializeDatabase() {
    const tables = [
        `CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            guild_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            content TEXT,
            attachments TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS deleted_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message_id TEXT,
            guild_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            content TEXT,
            attachments TEXT,
            deleted_by TEXT,
            deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS edited_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message_id TEXT NOT NULL,
            guild_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            old_content TEXT,
            new_content TEXT,
            edited_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS vc_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            joined_at DATETIME NOT NULL,
            left_at DATETIME,
            duration_seconds INTEGER
        )`,
        `CREATE TABLE IF NOT EXISTS emoji_usage (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            emoji TEXT NOT NULL,
            message_id TEXT,
            used_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS daily_stats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            date DATE NOT NULL,
            stats_json TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(guild_id, date)
        )`,
        `CREATE TABLE IF NOT EXISTS guild_config (
            guild_id TEXT PRIMARY KEY,
            audit_channel_id TEXT,
            activity_channel_id TEXT,
            summary_channel_id TEXT,
            category_id TEXT,
            boss_role_id TEXT,
            timezone TEXT DEFAULT 'Asia/Kolkata',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS audit_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            event_type TEXT NOT NULL,
            target_id TEXT,
            executor_id TEXT,
            details TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS member_activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            guild_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            date DATE NOT NULL,
            messages_sent INTEGER DEFAULT 0,
            messages_deleted INTEGER DEFAULT 0,
            messages_edited INTEGER DEFAULT 0,
            reactions_added INTEGER DEFAULT 0,
            vc_seconds INTEGER DEFAULT 0,
            UNIQUE(guild_id, user_id, date)
        )`
    ];

    const indexes = [
        'CREATE INDEX IF NOT EXISTS idx_messages_guild_date ON messages(guild_id, created_at)',
        'CREATE INDEX IF NOT EXISTS idx_deleted_guild_date ON deleted_messages(guild_id, deleted_at)',
        'CREATE INDEX IF NOT EXISTS idx_edited_guild_date ON edited_messages(guild_id, edited_at)',
        'CREATE INDEX IF NOT EXISTS idx_vc_guild_date ON vc_sessions(guild_id, joined_at)',
        'CREATE INDEX IF NOT EXISTS idx_emoji_guild_date ON emoji_usage(guild_id, used_at)',
        'CREATE INDEX IF NOT EXISTS idx_audit_guild_date ON audit_events(guild_id, created_at)',
        'CREATE INDEX IF NOT EXISTS idx_activity_guild_date ON member_activity(guild_id, date)',
        'CREATE INDEX IF NOT EXISTS idx_vc_user_active ON vc_sessions(user_id, left_at)'
    ];

    for (const sql of [...tables, ...indexes]) {
        await runQuery(sql);
    }

    console.log('[Database] Initialized successfully');
}

module.exports = { db, runQuery, getAll, getOne };
