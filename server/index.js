// Import all the tools we need
const express = require('express');
const cors = require('cors');
require('dotenv').config({ quiet: true }); // Loads server/.env once, for the whole server
require('./db'); // Opens the SQLite database (server/data/fytchk.db) and creates the tables if needed

// Create the Express app
const app = express();

// Set up middleware
app.use(cors()); // Allows your frontend to talk to this server
app.use(express.json({ limit: '25mb' })); // Understands JSON; the limit is raised because photos are sent as base64 text

// --- API Routes ---
app.use('/api/auth', require('./routes/auth'));         // login / register
app.use('/api/wardrobe', require('./routes/wardrobe')); // your saved clothes
app.use('/api/ai', require('./routes/ai'));             // Gemini: tag, stylist, try-on

// Define the port the server will run on
const PORT = process.env.PORT || 5000;

// Start the server and listen for requests
app.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));
