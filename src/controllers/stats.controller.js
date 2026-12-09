import * as Stats from '../models/stats.model.js';
import { asyncHandler } from '../utils/http.js';

export const dashboard = asyncHandler(async (_req, res) => {
  res.json(await Stats.dashboard());
});
