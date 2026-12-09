import { HttpError } from '../utils/http.js';

// Files are already saved by the multer middleware; we just tell the browser where they are.
export const uploaded = (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'Choose at least one image');
  res.status(201).json({ urls: req.files.map((f) => `/uploads/${f.filename}`) });
};
