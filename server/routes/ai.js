// The AI routes the browser calls. Mounted at /api/ai in index.js, so '/stylist' here means POST /api/ai/stylist.
// Both routes look up YOUR clothes in the database themselves; the browser only sends ids.
// (Tagging new clothes happens when you save them: see routes/wardrobe.js.)

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const ClothingItem = require('../models/ClothingItem');
const cloudinary = require('../services/cloudinary');
const gemini = require('../services/gemini');

// Every AI route needs a login token, so only logged-in users can spend your Gemini credits.
router.use(auth);

const TOP_CATEGORIES = ['top', 'outerwear'];
const isTop = item => TOP_CATEGORIES.includes(item?.category);
const isBottom = item => item?.category === 'bottom';
const isOnePiece = item => item?.category === 'one-piece';

// If an outside service fails, tell the browser why (e.g. "credits depleted") instead of a vague error.
// 502 = "a service we depend on had a problem".
function sendServiceError(res, err) {
    console.error('AI route error:', err.message);
    res.status(502).json({ msg: err.message });
}

// POST /api/ai/stylist
// Body:  { occasion, count }
// Reply: { outfits: [{ selectedTopId, selectedBottomId, reasoning }] }   (selectedBottomId is null for a one-piece)
router.post('/stylist', async (req, res) => {
    const { occasion, count } = req.body;
    if (!occasion) return res.status(400).json({ msg: 'Please describe the occasion.' });

    const wardrobe = ClothingItem.listForUser(req.user.id);
    const hasTopAndBottom = wardrobe.some(isTop) && wardrobe.some(isBottom);
    if (!hasTopAndBottom && !wardrobe.some(isOnePiece)) {
        return res.status(400).json({ msg: 'Add at least one top and one bottom (or a one-piece) to your wardrobe first.' });
    }

    const outfitCount = Math.min(Math.max(Number(count) || 1, 1), 6); // keep it between 1 and 6
    // Gemini only needs the tags, not the photos
    const tags = wardrobe.map(({ id, category, type, color, pattern, style }) =>
        ({ id: String(id), category, type, color, pattern, style }));

    let suggestions;
    try {
        suggestions = await gemini.suggestOutfits(occasion, outfitCount, tags);
    } catch (err) {
        return sendServiceError(res, err);
    }

    // Gemini can make mistakes: keep only outfits that use real items of the right kind.
    const byId = new Map(wardrobe.map(item => [String(item.id), item]));
    const outfits = suggestions
        .map(o => {
            const top = byId.get(String(o.selectedTopId));
            const bottom = byId.get(String(o.selectedBottomId));
            if (isOnePiece(top)) return { selectedTopId: String(top.id), selectedBottomId: null, reasoning: o.reasoning };
            if (isTop(top) && isBottom(bottom)) {
                return { selectedTopId: String(top.id), selectedBottomId: String(bottom.id), reasoning: o.reasoning };
            }
            return null; // invalid suggestion
        })
        .filter(Boolean);

    if (outfits.length === 0) {
        return res.status(502).json({ msg: "The AI couldn't put together a valid outfit. Please try again." });
    }
    res.json({ outfits });
});

// POST /api/ai/tryon
// Body:  { person: { data: <base64>, mimeType }, topId, bottomId? }   (no bottomId for a one-piece)
// Reply: { image: { data, mimeType } }
router.post('/tryon', async (req, res) => {
    const { person, topId, bottomId } = req.body;
    if (!person?.data || !person?.mimeType || !topId) {
        return res.status(400).json({ msg: 'A photo of you and a top (or one-piece) are required.' });
    }

    const top = ClothingItem.findForUser(topId, req.user.id);
    if (!isTop(top) && !isOnePiece(top)) return res.status(404).json({ msg: 'That top is not in your wardrobe.' });
    let bottom = null;
    if (!isOnePiece(top)) {
        bottom = ClothingItem.findForUser(bottomId, req.user.id);
        if (!isBottom(bottom)) return res.status(404).json({ msg: 'Please choose a bottom from your wardrobe.' });
    }

    try {
        // The clothes' photos live on Cloudinary; fetch them here so the browser doesn't have to send them
        const [topImage, bottomImage] = await Promise.all([
            cloudinary.downloadImage(top.imageUrl),
            bottom ? cloudinary.downloadImage(bottom.imageUrl) : null,
        ]);
        res.json({ image: await gemini.tryOn(person, topImage, bottomImage) });
    } catch (err) {
        sendServiceError(res, err);
    }
});

module.exports = router;
