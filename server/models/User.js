// Everything the server does with the "users" table.

const db = require('../db');

// Returns { id, username, passwordHash } or undefined if there's no such user.
function findByUsername(username) {
    return db
        .prepare('SELECT id, username, password_hash AS passwordHash FROM users WHERE username = ?')
        .get(username);
}

// Saves a new user and returns their new id. The password must already be hashed.
function create(username, passwordHash) {
    const result = db
        .prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
        .run(username, passwordHash);
    return result.lastInsertRowid;
}

module.exports = { findByUsername, create };
