// Login + register. Mounted at /api/auth in index.js.
// Both reply with a login token (JWT) that the browser sends back on protected routes.

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// A signed token that says "this is user <id>", valid for 7 days (then you log in again).
function makeToken(userId) {
    return jwt.sign({ user: { id: userId } }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

// POST /api/auth/register   Body: { username, password }   Reply: { token }
router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ msg: 'Username and password are required.' });
    try {
        if (User.findByUsername(username)) return res.status(400).json({ msg: 'User already exists' });

        const passwordHash = await bcrypt.hash(password, 10); // never store the real password
        const userId = User.create(username, passwordHash);
        res.status(201).json({ token: makeToken(userId) });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server error' });
    }
});

// POST /api/auth/login   Body: { username, password }   Reply: { token }
router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ msg: 'Username and password are required.' });
    try {
        const user = User.findByUsername(username);
        // Same message for "no such user" and "wrong password", so nobody can probe which usernames exist
        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(400).json({ msg: 'Invalid credentials' });
        }
        res.json({ token: makeToken(user.id) });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server error' });
    }
});

module.exports = router;
