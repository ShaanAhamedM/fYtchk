const mongoose = require('mongoose');

// This defines the structure of a clothing item in your database
const ClothingItemSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // This links the item to a specific User
        required: true,
    },
    imageUrl: {
        type: String,
        required: true,
    },
    publicId: { // This is Cloudinary's ID for the image
        type: String,
        required: true,
    },
    // AI Generated data:
    category: String,
    type: String,
    color: String,
    pattern: String,
    style: String,
});

module.exports = mongoose.model('ClothingItem', ClothingItemSchema);

