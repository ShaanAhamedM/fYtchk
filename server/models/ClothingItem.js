// Everything the server does with the "clothing_items" table.
// The database uses snake_case column names; the rest of the app uses camelCase, converted here.

const db = require('../db');

const COLUMNS = `id, image_url AS imageUrl, category, type, color, pattern, style, created_at AS createdAt`;

// All of one user's clothes, newest first.
function listForUser(userId) {
    return db
        .prepare(`SELECT ${COLUMNS} FROM clothing_items WHERE user_id = ? ORDER BY id DESC`)
        .all(userId);
}

// Saves one item and returns it the same way listForUser does.
function create(userId, { imageUrl, publicId, category, type, color, pattern, style }) {
    const result = db
        .prepare(`INSERT INTO clothing_items (user_id, image_url, public_id, category, type, color, pattern, style)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(userId, imageUrl, publicId, category, type, color, pattern, style);
    return db.prepare(`SELECT ${COLUMNS} FROM clothing_items WHERE id = ?`).get(result.lastInsertRowid);
}

// One item, but only if it belongs to this user (otherwise undefined). Includes publicId for Cloudinary.
function findForUser(id, userId) {
    return db
        .prepare(`SELECT ${COLUMNS}, public_id AS publicId FROM clothing_items WHERE id = ? AND user_id = ?`)
        .get(id, userId);
}

// Deletes one item, only if it belongs to this user.
function remove(id, userId) {
    db.prepare('DELETE FROM clothing_items WHERE id = ? AND user_id = ?').run(id, userId);
}

module.exports = { listForUser, create, findForUser, remove };
