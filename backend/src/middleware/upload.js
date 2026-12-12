import multer from 'multer';

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (PNG, JPG, WEBP, GIF) are allowed.'));
  }
};

/**
 * In-memory multer upload middleware compatible with Netlify Functions (no ephemeral disk).
 * Limit is 2 MB so base64-encoded Data URLs fit cleanly inside serverless payload limits.
 */
export const uploadImageMiddleware = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
});

/**
 * Converts an uploaded memory file into a Data URL safe to store in MongoDB.
 */
export function fileToDataUrl(file) {
  if (!file || !file.buffer) {
    return '';
  }
  const mime = file.mimetype || 'image/jpeg';
  return `data:${mime};base64,${file.buffer.toString('base64')}`;
}
