// Import all the tools we need
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config({ quiet: true }); // Loads server/.env once, for the whole server

// Create the Express app
const app = express();

// Set up middleware
app.use(cors()); // Allows your frontend to talk to this server
app.use(express.json({ limit: '25mb' })); // Understands JSON; the limit is raised because photos are sent as base64 text

// --- Connect to the Database ---
// If the database is unreachable we log it but keep running, so routes that don't need it (like /api/ai) still work.
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB connected successfully!');
    } catch (error) {
        console.error('MongoDB connection failed (login + saved wardrobe will not work):', error.message);
    }
};
connectDB();

// --- API Routes ---
app.use('/api/auth', require('./routes/auth'));         // login / register
app.use('/api/wardrobe', require('./routes/wardrobe')); // saved clothes (needs the database)
app.use('/api/ai', require('./routes/ai'));             // Gemini: tag, stylist, try-on

// Define the port the server will run on
const PORT = process.env.PORT || 5000;

// Start the server and listen for requests
app.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
