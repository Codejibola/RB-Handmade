import * as Requests from '../models/customRequests.model.js';
import { sendCustomRequestAlert } from '../utils/mailer.js';
import { HttpError, asyncHandler, clean, emailField, int, need, phoneField } from '../utils/http.js';

export const STATUSES = ['new', 'in_talks', 'accepted', 'done', 'declined'];

export const create = asyncHandler(async (req, res) => {
  const b = req.body;
  const description = need(b.description, 'Description', 2000);
  if (description.length < 10) throw new HttpError(400, 'Tell us a little more about what you have in mind');
  const request = await Requests.create({
    name: need(b.name, 'Name', 100),
    phone: phoneField(b.phone),
    email: clean(b.email, 160) ? emailField(b.email) : '',
    description,
    budget: clean(b.budget, 60),
  });
  sendCustomRequestAlert(request);
  res.status(201).json({ ok: true });
});

export const list = asyncHandler(async (req, res) => {
  const status = clean(req.query.status, 20);
  res.json({ requests: await Requests.list({ status: STATUSES.includes(status) ? status : undefined }) });
});

export const update = asyncHandler(async (req, res) => {
  const id = int(req.params.id, 'Id', { min: 1 });
  const current = await Requests.findById(id);
  if (!current) throw new HttpError(404, 'Request not found');
  const status = req.body.status === undefined ? current.status : req.body.status;
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status');
  const adminNote = req.body.adminNote === undefined ? current.adminNote : clean(req.body.adminNote, 1000);
  res.json({ request: await Requests.update(id, { status, adminNote }) });
});

export const remove = asyncHandler(async (req, res) => {
  const ok = await Requests.remove(int(req.params.id, 'Id', { min: 1 }));
  if (!ok) throw new HttpError(404, 'Request not found');
  res.json({ ok: true });
});
