import { HttpError } from '../utils/http.js';

export function notFoundApi(_req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Each image must be under 6 MB' });
  if (err.name === 'MulterError') return res.status(400).json({ error: 'Upload failed. Check the images and try again' });
  if (err.code === '23505') return res.status(409).json({ error: 'That already exists' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
