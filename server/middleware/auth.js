const jwt = require('jsonwebtoken');
require('dotenv').config();

// This function acts as a bouncer for our protected routes
module.exports = function(req, res, next) {
    // Get the user's login token from the request header
    const token = req.header('x-auth-token');

    // Check if there's no token
    if (!token) {
        return res.status(401).json({ msg: 'No token, authorization denied' });
    }

    // If there is a token, verify that it's real and not expired
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        // If it's valid, attach the user's ID to the request and let them pass
        req.user = decoded.user;
        next();
    } catch (err) {
        // If it's not valid, deny access
        res.status(401).json({ msg: 'Token is not valid' });
    }
};

