// Your saved clothes. Mounted at /api/wardrobe in index.js.
// Every route here needs a login token: the `auth` bouncer sets req.user.id, so you only ever see YOUR clothes.

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ClothingItem = require('../models/ClothingItem');
const cloudinary = require('../services/cloudinary');
const gemini = require('../services/gemini');

// GET /api/wardrobe
// Reply: [{ id, imageUrl, category, type, color, pattern, style, createdAt }, ...]
router.get('/', auth, (req, res) => {
    try {
        res.json(ClothingItem.listForUser(req.user.id));
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server error' });
    }
});

// POST /api/wardrobe
// Body:  { imageBase64, mimeType }   (one photo per request)
// Reply: { item, warning? }
// Steps: store the photo on Cloudinary AND ask Gemini for tags (both at the same time) → save to the database.
router.post('/', auth, async (req, res) => {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64 || !mimeType) {
        return res.status(400).json({ msg: 'imageBase64 and mimeType are required.' });
    }

    // allSettled = wait for both, even if one fails, so we can decide what to do with each result
    const [upload, tags] = await Promise.allSettled([
        cloudinary.uploadImage(imageBase64, mimeType),
        gemini.tagClothing(imageBase64, mimeType),
    ]);

    // Without the photo there's nothing to save
    if (upload.status === 'rejected') {
        console.error('Cloudinary upload failed:', upload.reason.message);
        return res.status(502).json({ msg: `Photo upload failed: ${upload.reason.message}` });
    }

    // Without tags we still save the photo, as "Uncategorized" (same as the app did before)
    let warning;
    let metadata = tags.value;
    if (tags.status === 'rejected') {
        console.error('Tagging failed:', tags.reason.message);
        warning = `Saved, but couldn't tag it: ${tags.reason.message}`;
        metadata = { category: 'Uncategorized' };
    }

    try {
        const item = ClothingItem.create(req.user.id, { ...upload.value, ...metadata });
        res.status(201).json(warning ? { item, warning } : { item });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ msg: 'Server error' });
    }
});

// DELETE /api/wardrobe/:id
// Reply: { deleted: id }
// Removes the item from the database and its photo from Cloudinary. Only works on your own items.
router.delete('/:id', auth, async (req, res) => {
    const item = ClothingItem.findForUser(req.params.id, req.user.id);
    if (!item) return res.status(404).json({ msg: 'That item is not in your wardrobe.' });

    try {
        ClothingItem.remove(item.id, req.user.id);
    } catch (err) {
        console.error(err.message);
        return res.status(500).json({ msg: 'Server error' });
    }
    // The item is gone from your wardrobe either way; a leftover photo on Cloudinary is only logged
    cloudinary.deleteImage(item.publicId).catch(err => console.error('Cloudinary delete failed:', err.message));
    res.json({ deleted: item.id });
});

module.exports = router;
