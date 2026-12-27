// Small shared helpers: tokens, dates, welcome seed data, email.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';

function signToken(user) {
  return jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });
}
function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}
function publicUser(u) {
  if (!u) return null;
  const { passwordHash, resetTokenHash, resetTokenExpiresAt, ...safe } = u;
  return { ...safe, hasPassword: Boolean(passwordHash) };
}
function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// First-login welcome data so the dashboard looks alive like the design.
// Everything is the user's own and deletable.
async function seedWelcome(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.seeded) return;
  await prisma.task.createMany({
    data: [
      { userId, title: 'Plan your day in ORDEXA', category: 'Personal', priority: 'Medium', dueDate: todayStr(0), timeLabel: 'Anytime' },
      { userId, title: 'Pick up groceries for the week', category: 'Errands', priority: 'Medium', dueDate: todayStr(0), timeLabel: '6:00 PM' },
      { userId, title: 'Book the dentist check-up', category: 'Health', priority: 'Low', dueDate: todayStr(0), timeLabel: 'Anytime' },
      { userId, title: 'Morning walk', category: 'Health', priority: 'Low', dueDate: todayStr(0), timeLabel: '7:15 AM', isDone: true, completedAt: new Date() },
      { userId, title: 'Weekly planning', category: 'Personal', priority: 'Low', dueDate: todayStr(2), timeLabel: '5:30 PM' },
      { userId, title: 'Gift shopping', category: 'Errands', priority: 'Medium', dueDate: todayStr(4), timeLabel: '2:00 PM' },
    ],
  });
  await prisma.goal.createMany({
    data: [
      { userId, title: 'Read 24 books', category: 'Personal growth', dueLabel: 'Due 30 Nov', current: 9, target: 24, unit: 'books', color: '#8B7BB8' },
      { userId, title: 'Build an emergency fund', category: 'Finance', dueLabel: 'Due 31 Dec', current: 6, target: 10, unit: 'months', color: '#5F8A72' },
      { userId, title: 'Run a 10K by spring', category: 'Health', dueLabel: 'Due 20 Mar', current: 3, target: 8, unit: 'training weeks', color: '#E0A899' },
    ],
  });
  await prisma.importantDate.createMany({
    data: [
      { userId, title: 'Annual health check', dateLabel: '3 Mar', quarter: 1, priority: 'Low' },
      { userId, title: 'Renew passport', dateLabel: '12 Feb', quarter: 1, priority: 'Medium' },
      { userId, title: 'Plan the summer trip', dateLabel: '20 Apr', quarter: 2, priority: 'Medium' },
      { userId, title: 'Review savings plan', dateLabel: '30 Jun', quarter: 2, priority: 'Low' },
      { userId, title: 'Book the Goa trip', dateLabel: '8 Aug', quarter: 3, priority: 'Medium' },
      { userId, title: 'Renew car insurance', dateLabel: '25 Sep', quarter: 3, priority: 'Low' },
      { userId, title: 'Year-end review', dateLabel: '15 Dec', quarter: 4, priority: 'High' },
      { userId, title: "Set next year's goals", dateLabel: '20 Dec', quarter: 4, priority: 'Medium' },
    ],
  });
  await prisma.note.createMany({
    data: [
      { userId, title: 'Welcome to ORDEXA', body: '<p>Everything in its place, and a little calmer.</p><p>Tick tasks off in <b>Today</b>, plan the <b>Week</b> and <b>Month</b>, keep goals in <b>Yearly</b>, and jot anything else here in Notes.</p>', pinned: true },
      { userId, title: 'Goa trip packing list', body: '<p>Four days, mostly linen and cotton. Pack a light layer for the evenings too.</p><ul><li>Sunscreen and a wide-brim hat</li><li>Power bank and travel adaptor</li><li>Printed copies of the hotel booking</li></ul>' },
      { userId, title: 'Home office ideas', body: '<p>Floating shelf, plant by the window.</p>' },
    ],
  });
  await prisma.user.update({ where: { id: userId }, data: { seeded: true } });
}

// Password-reset email via Brevo HTTP API (Render free blocks SMTP).
// If not configured, skip — the API response stays generic, but log why
// (status/error code only; never the key, link, or recipient).
async function sendResetEmail(email, link) {
  const key = process.env.BREVO_API_KEY;
  const from = process.env.MAIL_FROM || '';
  if (!key || !from) {
    console.warn(`[email] reset email not sent: ${!key ? 'BREVO_API_KEY' : 'MAIL_FROM'} is not set`);
    return false;
  }
  const m = from.match(/^(.*?)\s*<(.+)>$/);
  const sender = m ? { name: m[1] || 'ORDEXA', email: m[2] } : { name: 'ORDEXA', email: from };
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender,
        to: [{ email }],
        subject: 'Reset your ORDEXA password',
        textContent: `Hi,\n\nUse this link to set a new ORDEXA password (valid 1 hour):\n${link}\n\nIf you did not ask for this, ignore this email.\n\n— ORDEXA`,
      }),
    });
    if (!res.ok) {
      let code = '';
      try { code = (await res.json()).code || ''; } catch { /* non-JSON error body */ }
      console.error(`[email] Brevo reset email failed: status ${res.status}${code ? ` code ${code}` : ''}`);
    }
    return res.ok;
  } catch (err) {
    console.error(`[email] Brevo reset email failed: ${err.name || 'network error'}`);
    return false;
  }
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

module.exports = { signToken, verifyToken, publicUser, todayStr, seedWelcome, sendResetEmail, sha256 };
