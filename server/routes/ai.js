// The AI routes the browser calls. Each one checks the request, then hands off to services/gemini.js.
// Mounted at /api/ai in index.js, so '/tag' here means POST /api/ai/tag.

const express = require('express');
const router = express.Router();
const gemini = require('../services/gemini');

// If Gemini fails, tell the browser why (e.g. "credits depleted") instead of a vague error.
// 502 = "the server we depend on had a problem".
function sendGeminiError(res, err) {
    console.error('Gemini error:', err.message);
    res.status(502).json({ msg: err.message });
}

// POST /api/ai/tag
// Body:  { imageBase64, mimeType }
// Reply: { category, type, color, pattern, style }
router.post('/tag', async (req, res) => {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64 || !mimeType) {
        return res.status(400).json({ msg: 'imageBase64 and mimeType are required.' });
    }
    try {
        res.json(await gemini.tagClothing(imageBase64, mimeType));
    } catch (err) {
        sendGeminiError(res, err);
    }
});

// POST /api/ai/stylist
// Body:  { occasion, count, wardrobe: [{ id, category, type, color, pattern, style }] }
// Reply: { outfits: [{ selectedTopId, selectedBottomId, reasoning }] }
router.post('/stylist', async (req, res) => {
    const { occasion, count, wardrobe } = req.body;
    if (!occasion || !Array.isArray(wardrobe) || wardrobe.length < 2) {
        return res.status(400).json({ msg: 'An occasion and at least two wardrobe items are required.' });
    }
    const outfitCount = Math.min(Math.max(Number(count) || 1, 1), 6); // keep it between 1 and 6
    try {
        res.json({ outfits: await gemini.suggestOutfits(occasion, outfitCount, wardrobe) });
    } catch (err) {
        sendGeminiError(res, err);
    }
});

// POST /api/ai/tryon
// Body:  { person, top, bottom? }  — each is { data: <base64>, mimeType }. No bottom = one-piece.
// Reply: { image: { data, mimeType } }
router.post('/tryon', async (req, res) => {
    const { person, top, bottom } = req.body;
    if (!person?.data || !top?.data) {
        return res.status(400).json({ msg: 'A person photo and a top (or one-piece) are required.' });
    }
    try {
        res.json({ image: await gemini.tryOn(person, top, bottom) });
    } catch (err) {
        sendGeminiError(res, err);
    }
});

module.exports = router;
