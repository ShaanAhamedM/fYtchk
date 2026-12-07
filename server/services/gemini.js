// Everything that talks to Google Gemini lives in this file.
// The API key is read from server/.env, so it never reaches the browser.

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
const TEXT_MODEL = 'gemini-2.5-flash';         // tagging clothes + picking outfits
const IMAGE_MODEL = 'gemini-2.5-flash-image';  // virtual try-on (generates an image)

// Sends one request to Gemini and returns its JSON reply.
// If Gemini says no (bad key, no credits, ...), we throw an error carrying Google's message.
async function callGemini(model, payload) {
    const response = await fetch(`${BASE_URL}${model}:generateContent`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY, // sent as a header, not in the URL, so it doesn't end up in logs
        },
        body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.error?.message || `Gemini request failed (${response.status})`);
    }
    return data;
}

// Gemini's reply is a list of "parts": text answers are in part.text, images in part.inlineData.
const firstPart = (data, key) => data.candidates?.[0]?.content?.parts?.find(p => p[key]);

// 1) Look at one clothing photo and describe it as tags.
async function tagClothing(imageBase64, mimeType) {
    const prompt = `Analyze the clothing item in the image and describe it:
- category: top, bottom, one-piece, outerwear, accessory or footwear
- type: the specific item, e.g. t-shirt, jeans, dress, jacket, scarf, sneakers
- color: the primary color, or "multi-color"
- pattern: e.g. solid, striped, floral, plaid, graphic
- style: e.g. casual, formal, sporty, bohemian, minimalist`;

    const data = await callGemini(TEXT_MODEL, {
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType, data: imageBase64 } }] }],
        generationConfig: {
            // Forces Gemini to answer with exactly this JSON shape
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    category: { type: 'STRING' },
                    type: { type: 'STRING' },
                    color: { type: 'STRING' },
                    pattern: { type: 'STRING' },
                    style: { type: 'STRING' },
                },
                required: ['category', 'type', 'color', 'pattern', 'style'],
            },
        },
    });
    return JSON.parse(firstPart(data, 'text').text);
}

// 2) Given an occasion and the wardrobe's tags (no photos), pick `count` outfits.
// An outfit is a top + a bottom, or a one-piece on its own (then selectedBottomId is left empty).
async function suggestOutfits(occasion, count, wardrobe) {
    const prompt = `You are a world-class fashion stylist. I need an outfit for this occasion: "${occasion}".
Here is my wardrobe as a JSON array:
${JSON.stringify(wardrobe, null, 2)}

Suggest exactly ${count} distinct outfits, using only ids from the wardrobe above. Each outfit is either:
- a "top" or "outerwear" item (selectedTopId) plus a "bottom" item (selectedBottomId), or
- a "one-piece" item on its own (selectedTopId), with selectedBottomId left as an empty string.
Give a brief one-sentence reason for each.`;

    const data = await callGemini(TEXT_MODEL, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: 'OBJECT',
                properties: {
                    outfits: {
                        type: 'ARRAY',
                        items: {
                            type: 'OBJECT',
                            properties: {
                                selectedTopId: { type: 'STRING' },
                                selectedBottomId: { type: 'STRING' },
                                reasoning: { type: 'STRING' },
                            },
                            required: ['selectedTopId', 'reasoning'],
                        },
                    },
                },
                required: ['outfits'],
            },
        },
    });
    return JSON.parse(firstPart(data, 'text').text).outfits;
}

// 3) Dress the person in the given clothes. `bottom` is left out for a one-piece (e.g. a dress).
// Each image is { data: <base64>, mimeType }. Returns the generated image the same way.
async function tryOn(person, top, bottom) {
    const instruction = bottom
        ? 'Make the person in the first image wear the top from the second image and the bottom from the third image.'
        : 'Make the person in the first image wear the one-piece garment from the second image.';

    const images = [person, top, bottom].filter(Boolean).map(img => ({ inlineData: img }));
    const data = await callGemini(IMAGE_MODEL, {
        contents: [{ parts: [{ text: instruction }, ...images] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    });

    const imagePart = firstPart(data, 'inlineData');
    if (!imagePart) throw new Error('Gemini did not return an image. Try different photos.');
    return { data: imagePart.inlineData.data, mimeType: imagePart.inlineData.mimeType || 'image/png' };
}

module.exports = { tagClothing, suggestOutfits, tryOn };
