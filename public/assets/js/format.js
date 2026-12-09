// Pure helpers shared by the storefront and the admin panel.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const money = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');

export const formatDate = (iso, withTime = false) =>
  new Date(iso).toLocaleDateString('en-NG', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });

// Journal text: blank line = new paragraph, a line starting with "## " = heading. Everything is escaped.
export function renderBody(text) {
  const out = [];
  let para = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(esc).join('<br>')}</p>`);
    para = [];
  };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) flush();
    else if (line.startsWith('## ')) {
      flush();
      out.push(`<h2>${esc(line.slice(3))}</h2>`);
    } else para.push(line);
  }
  flush();
  return out.join('');
}

export const STATUS_LABEL = {
  awaiting_payment: 'Awaiting payment',
  paid: 'Paid, to be made',
  processing: 'Being made',
  shipped: 'On its way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
