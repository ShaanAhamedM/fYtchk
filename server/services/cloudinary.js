// Everything that talks to Cloudinary (where clothing photos are stored) lives here.
// Keys come from server/.env.

const cloudinary = require('cloudinary').v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Uploads one photo (base64) and returns { imageUrl, publicId }.
// imageUrl is a normal https link the browser can show; publicId is Cloudinary's name for it.
async function uploadImage(imageBase64, mimeType) {
    const result = await cloudinary.uploader.upload(`data:${mimeType};base64,${imageBase64}`, {
        folder: 'fytchk-wardrobe',
    });
    return { imageUrl: result.secure_url, publicId: result.public_id };
}

// Deletes a photo from Cloudinary by its publicId.
async function deleteImage(publicId) {
    await cloudinary.uploader.destroy(publicId);
}

// Downloads a stored photo and returns it as { data: <base64>, mimeType }, the shape Gemini wants.
async function downloadImage(imageUrl) {
    const response = await fetch(imageUrl);
    if (!response.ok) throw new Error(`Couldn't download photo (${response.status})`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return { data: bytes.toString('base64'), mimeType: response.headers.get('content-type') || 'image/jpeg' };
}

module.exports = { uploadImage, deleteImage, downloadImage };
