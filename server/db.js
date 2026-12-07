// The database: one SQLite file at server/data/fytchk.db (gitignored).
// SQLite needs no account or separate server. The whole database is that one file.
// You can open it with "DB Browser for SQLite" or the VS Code "SQLite Viewer" extension to see your data.

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true }); // create server/data/ the first time

const db = new Database(path.join(DATA_DIR, 'fytchk.db'));
db.pragma('foreign_keys = ON');  // enforce "every clothing item belongs to a real user"
db.pragma('journal_mode = WAL'); // faster and safer writes

// Create the tables if they don't exist yet (safe to run on every start).
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        username      TEXT NOT NULL UNIQUE,          -- no two users with the same name
        password_hash TEXT NOT NULL,                 -- bcrypt hash, never the real password
        created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS clothing_items (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- whose item this is
        image_url  TEXT NOT NULL,                    -- where Cloudinary stores the photo
        public_id  TEXT NOT NULL,                    -- Cloudinary's id for the photo (needed to delete it later)
        category   TEXT,                             -- the tags below come from Gemini
        type       TEXT,
        color      TEXT,
        pattern    TEXT,
        style      TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
`);

console.log('Database ready:', path.join('server', 'data', 'fytchk.db'));

module.exports = db;
