import nodemailer from 'nodemailer';

/* Email through the owner's Gmail (SMTP with a Gmail app password).
   Netlify environment variables:
     GMAIL_USER          the Gmail address, e.g. you@gmail.com
     GMAIL_APP_PASSWORD  16-letter app password from myaccount.google.com/apppasswords
   Without them, mailReady() is false and nothing is sent (the order still
   goes through). Gmail allows about 500 emails a day. */
export const mailReady = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
export const OWNER = () => process.env.GMAIL_USER;

const BRAND = 'WTFS – What Their Fashions';
let transport;
const tx = () => (transport ||= nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, '') },
  connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
}));

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Plain text plus a simple HTML version built from the same lines.
// lines: strings; a line starting with "# " is a heading, "" is a gap.
const html = (lines) => `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#111">
<div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#0b0b0c;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:900;letter-spacing:.08em">WTFS <span style="color:#e3061f;font-weight:700;font-size:12px;letter-spacing:.2em">WHAT THE FASHIONS</span></div>
<div style="background:#fff;padding:20px;border-radius:0 0 12px 12px;line-height:1.55;font-size:15px">${lines.map((l) => (l === '' ? '<div style="height:10px"></div>' : l.startsWith('# ') ? `<h2 style="font-size:18px;margin:0 0 8px">${esc(l.slice(2))}</h2>` : `<div>${esc(l)}</div>`)).join('\n')}</div></div></body></html>`;

export const sendMail = async ({ to, subject, lines, replyTo }) => {
  if (!mailReady() || !to) return false;
  try {
    await tx().sendMail({
      from: `"${BRAND}" <${process.env.GMAIL_USER}>`,
      to, subject, replyTo: replyTo || process.env.GMAIL_USER,
      text: lines.map((l) => (l.startsWith('# ') ? l.slice(2).toUpperCase() : l)).join('\n'),
      html: html(lines),
    });
    return true;
  } catch (err) {
    console.error('mail_failed', subject.slice(0, 40), err?.message);
    return false;
  }
};

/* ---------- order emails ---------- */
const rs = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;
const WA = '+91 63831 74213';
const itemLines = (o) => o.items.map((i) => `• ${i.name} – size ${i.size} – ${rs(i.price)} – delivery in ${i.delivery}`);
const near = (l) => (l ? `near ${String(l).replace(/^near\s+/i, '')}` : '');
const addr = (o) => [o.address, near(o.landmark), `${o.city} – ${o.pincode}`, o.state].filter(Boolean).join(', ');
const foot = ['', `Track your order or ask anything: WhatsApp us on ${WA} with your order number.`, 'Policies: https://wtfs.in/policies/', '', '– Team WTFS'];

const CUSTOMER = {
  placed: (o) => ({
    subject: `${o.test ? '[TEST] ' : ''}Order ${o.id} received – WTFS`,
    lines: [`# Thanks, ${o.name.split(' ')[0]}! We got your order.`, `Order number: ${o.id}`, '', ...itemLines(o), o.cod ? `Total to pay in cash on delivery: ${rs(o.total)} (includes ${rs(o.codFee)} COD charge)` : `Total paid: ${rs(o.total)} (free shipping)`, '',
      o.cod ? 'Your order is confirmed. Please keep the cash ready when it is delivered. We will email you when it ships.' : o.payment?.via === 'cashfree' ? 'Your payment is confirmed. We are packing your order and will email you when it ships.' : 'We are checking your UPI payment now. You will get another email once it is confirmed.', '', `Delivering to: ${addr(o)}`, '',
      'You can cancel before we ship for a full refund. Once delivered, orders cannot be returned, exchanged or refunded.', ...foot],
  }),
  paid: (o) => ({
    subject: `Payment confirmed for ${o.id} – WTFS`,
    lines: [`# Payment confirmed`, `Hi ${o.name.split(' ')[0]}, we have received ${rs(o.total)} for order ${o.id}. Your tee is being packed.`, '', ...itemLines(o), '',
      'We will email you the tracking details as soon as it ships.', ...foot],
  }),
  shipped: (o) => ({
    subject: `Your order ${o.id} has shipped – WTFS`,
    lines: [`# It's on the way!`, `Hi ${o.name.split(' ')[0]}, order ${o.id} has been shipped to ${addr(o)}.`, '',
      ...(o.tracking ? [`Tracking: ${o.tracking}`, ''] : []), ...itemLines(o),
      ...(o.cod ? ['', `Cash on delivery: please keep ${rs(o.total)} ready.`] : []), ...foot],
  }),
  cancelled: (o) => ({
    subject: `Order ${o.id} cancelled – WTFS`,
    lines: [`# Order cancelled`, `Hi ${o.name.split(' ')[0]}, order ${o.id} has been cancelled.`,
      'If you paid for it, the full amount will be refunded to the same payment method within 5–7 working days.', ...foot],
  }),
};

export const emailCustomer = (kind, o) => {
  const m = CUSTOMER[kind]?.(o);
  return m && o.email ? sendMail({ to: o.email, ...m }) : Promise.resolve(false);
};

export const emailOwnerOrder = (o) => sendMail({
  to: OWNER(), replyTo: o.email,
  subject: o.cod ? `COD ORDER ${o.id} – ${rs(o.total)} – cash on delivery`
    : o.payment?.via === 'cashfree'
    ? `${o.test ? '[TEST – no real money] ' : ''}PAID ORDER ${o.id} – ${rs(o.total)} – Cashfree`
    : `NEW ORDER ${o.id} – ${rs(o.total)} – check UPI payment`,
  lines: [`# ${o.test ? 'TEST order' : 'New order'} ${o.id}`,
    o.cod ? `Total ${rs(o.total)} CASH ON DELIVERY (includes ${rs(o.codFee)} COD charge). Collect the cash at delivery. Pack it, then mark it Shipped on the admin page.`
    : o.payment?.via === 'cashfree' ? `Total ${rs(o.total)}, already paid through Cashfree${o.test ? ' (test mode, no real money)' : ''}. Pack it, then mark it Shipped on the admin page.`
      : `Total ${rs(o.total)} by UPI (note "WTFS ${o.id}"). Check your UPI app, then mark it Paid on the admin page.`, '',
    ...o.items.map((i) => `• ${i.name} – size ${i.size} – ${rs(i.price)} – ${i.ready ? 'IN STOCK' : 'make to order'} – ${i.delivery}`), '',
    `Name: ${o.name}`, `Phone: ${o.phone}`, `Email: ${o.email}`, `Address: ${addr(o)}`],
});

export { addr as addressLine };
