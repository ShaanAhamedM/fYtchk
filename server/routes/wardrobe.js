const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ClothingItem = require('../models/ClothingItem');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// --- Configuration ---
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'fytchk-wardrobe',
        allowed_formats: ['jpg', 'png', 'jpeg'],
    },
});
const upload = multer({ storage: storage });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// --- API Routes ---

// @route   GET /api/wardrobe
// @desc    Get all clothing items for the logged-in user
router.get('/', auth, async (req, res) => {
    try {
        const items = await ClothingItem.find({ user: req.user.id }).sort({ _id: -1 });
        res.json(items);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server Error' });
    }
});

// @route   POST /api/wardrobe/upload
// @desc    Upload MULTIPLE new clothing items
router.post('/upload', [auth, upload.array('clothingImages', 10)], async (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ msg: 'Please upload at least one image file.' });
    }
    try {
        const processingPromises = req.files.map(async (file) => {
            const imageUrl = file.path;
            const publicId = file.filename;
            const model = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
            const metadataPrompt = `Analyze the clothing item in the image and describe it. Your response MUST be a valid JSON object with the following structure: {"category": "e.g., top, bottom, one-piece, outerwear", "type": "e.g., t-shirt, jeans, dress, jacket", "color": "The primary color or 'multi-color'", "pattern": "e.g., solid, striped, floral, graphic", "style": "e.g., casual, formal, sporty, bohemian"}. Provide ONLY the JSON object.`;
            const imagePart = { inlineData: { data: file.buffer.toString("base64"), mimeType: file.mimetype } };
            const result = await model.generateContent([metadataPrompt, imagePart]);
            const responseText = result.response.text();
            const jsonString = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
            const metadata = JSON.parse(jsonString);
            const newItem = new ClothingItem({ user: req.user.id, imageUrl, publicId, ...metadata });
            return newItem.save();
        });
        const newItems = await Promise.all(processingPromises);
        res.status(201).json(newItems);
    } catch (err) {
        console.error('Error in multi-upload route:', err);
        res.status(500).json({ msg: 'Server Error during upload. Check API keys.' });
    }
});

// @route   POST /api/wardrobe/stylist
// @desc    Get an AI outfit recommendation
router.post('/stylist', auth, async (req, res) => {
    const { occasion } = req.body;
    try {
        const userWardrobe = await ClothingItem.find({ user: req.user.id });
        if (userWardrobe.length < 2) {
            return res.status(400).json({ msg: 'Not enough items for a recommendation.' });
        }
        const model = genAI.getGenerativeModel({ model: "gemini-pro" });
        const selectionPrompt = `You are a fashion stylist. A user needs an outfit for: "${occasion}". Their wardrobe is a JSON array: ${JSON.stringify(userWardrobe)}. Select the best "top" and "bottom". Your response MUST be a valid JSON object with this structure: {"selectedTopId": "the _id of the top", "selectedBottomId": "the _id of the bottom", "reasoning": "A brief explanation."}`;
        const result = await model.generateContent(selectionPrompt);
        const responseText = result.response.text();
        const jsonString = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
        const finalOutfit = JSON.parse(jsonString);
        const selectedTop = userWardrobe.find(item => item._id.toString() === finalOutfit.selectedTopId);
        const selectedBottom = userWardrobe.find(item => item._id.toString() === finalOutfit.selectedBottomId);
        if (!selectedTop || !selectedBottom) {
            return res.status(404).json({ msg: "AI could not find a suitable match." });
        }
        res.json({ selectedTop, selectedBottom, reasoning: finalOutfit.reasoning });
    } catch (err) {
        console.error('Error in stylist route:', err);
        res.status(500).json({ msg: 'Server Error during recommendation.' });
    }
});

module.exports = router;

