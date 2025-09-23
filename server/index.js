// Import all the tools we need
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config(); // This loads your .env file

// Create the Express app
const app = express();

// Set up middleware
app.use(cors()); // Allows your frontend to talk to this server
app.use(express.json()); // Allows the server to understand JSON data

// --- Connect to the Database ---
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB connected successfully!');
    } catch (error) {
        console.error('MongoDB connection failed:', error.message);
        process.exit(1); // Exit if we can't connect to the database
    }
};
connectDB(); // Run the function to connect to the database

// --- API Routes ---
// This tells the server to use your authentication routes (for login/register)
app.use('/api/auth', require('./routes/auth'));
// This tells the server to use your wardrobe routes (for uploading/fetching clothes)
app.use('/api/wardrobe', require('./routes/wardrobe'));

// Define the port the server will run on
const PORT = process.env.PORT || 5000;

// Start the server and listen for requests
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));

    

