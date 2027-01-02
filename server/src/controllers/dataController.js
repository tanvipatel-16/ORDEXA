// All user data: profile/settings, tasks, goals, important dates, notes.
// PRIVACY RULE: every single query filters by req.userId.
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { publicUser } = require('../utils/helpers');

const clean = (v) => String(v ?? '').trim();
// Length limits are REJECTED with a friendly message, never silently
// stored — huge input must not be able to bloat or crash the site.
const tooLong = (v, max, label) =>
  String(v ?? '').trim().length > max ? `${label} can be at most ${max} characters.` : null;
const PRIORITIES = ['High', 'Medium', 'Low'];
const priority = (v) => (PRIORITIES.includes(v) ? v : 'Low');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const daysInMonth = (y, m) => new Date(y, m, 0).getDate();
// Real calendar date, year 2000-2100. Rejects 04-04-54673, 2026-02-30, junk.
function validDateStr(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}
// "12 Feb" or "12 Feb 2027" with a real day/month and sane year.
function validDateLabel(s) {
  const m = /^(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{4}))?$/.exec(s || '');
  if (!m) return false;
  const mo = MONTHS.indexOf(m[2]) + 1;
  if (!mo) return false;
  const y = m[3] ? Number(m[3]) : 2024; // leap year so 29 Feb labels pass
  if (y < 2000 || y > 2100) return false;
  const d = Number(m[1]);
  return d >= 1 && d <= daysInMonth(y, mo);
}
// "Anytime", "6:00 PM" or 24h "18:00" (normalised to 12h). Garbage rejected.
function normaliseTime(v) {
  const s = clean(v);
  if (!s || s === 'Anytime') return 'Anytime';
  let m = /^(1[0-2]|[1-9]):([0-5]\d)\s?(AM|PM)$/i.exec(s);
  if (m) return `${Number(m[1])}:${m[2]} ${m[3].toUpperCase()}`;
  m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  if (m) {
    const h = Number(m[1]);
    return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  return null;
}
const intIn = (v, min, max) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

// Notes store simple editor HTML and the client renders it. Notes are
// private to their owner, but strip anything executable on save anyway
// (defence in depth with the CSP, which already blocks inline scripts):
// dangerous tags, event-handler attributes, javascript:/data: URLs.
function sanitiseNoteHtml(html) {
  return String(html)
    .replace(/<(script|style|iframe|object|embed|form|link|meta|base|title|svg|math)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|link|meta|base|title|svg|math|img|video|audio|source)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src|xlink:href|formaction|action)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (m, attr, _q, dq, sq, uq) => {
        const v = (dq ?? sq ?? uq ?? '').trim().toLowerCase();
        return /^(https?:|mailto:|#|\/)/.test(v) ? m : '';
      })
    .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, '');
}

// GET /api/bootstrap — everything the app needs after login, one call.
exports.bootstrap = async (req, res) => {
  const [user, tasks, monthlyTasks, goals, dates, notes] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.userId } }),
    prisma.task.findMany({ where: { userId: req.userId }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] }),
    prisma.monthlyTask.findMany({ where: { userId: req.userId }, orderBy: [{ month: 'asc' }, { week: 'asc' }, { createdAt: 'asc' }] }),
    prisma.goal.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'asc' } }),
    prisma.importantDate.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'asc' } }),
    prisma.note.findMany({ where: { userId: req.userId }, orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }] }),
  ]);
  if (!user) return res.status(401).json({ message: 'Please log in again.' });
  res.json({ user: publicUser(user), tasks, monthlyTasks, goals, dates, notes });
};

// PUT /api/me — profile + settings (whitelisted fields only).
exports.updateMe = async (req, res) => {
  const b = req.body || {};
  const data = {};
  if (b.name !== undefined) {
    const err = tooLong(b.name, 60, 'Name');
    if (err) return res.status(400).json({ message: err });
    data.name = clean(b.name) || 'Friend';
  }
  if (['Pebble', 'Sunny', 'Sprout', 'Cloud', 'Drop', 'Bloom'].includes(b.character)) data.character = b.character;
  if (['Light', 'Warm', 'Dark'].includes(b.appearance)) data.appearance = b.appearance;
  if (['India (GMT+5:30)', 'UTC', 'London (GMT+0)', 'New York (GMT-5)', 'Dubai (GMT+4)', 'Singapore (GMT+8)'].includes(b.timezone)) data.timezone = b.timezone;
  if (['English (India)', 'English (US)', 'Gujarati', 'Hindi'].includes(b.language)) data.language = b.language;
  for (const k of ['keepNotesPrivate', 'characterReactions', 'reminderDaily', 'reminderWeekly', 'reminderDeadline']) {
    if (typeof b[k] === 'boolean') data[k] = b[k];
  }
  const user = await prisma.user.update({ where: { id: req.userId }, data });
  res.json({ user: publicUser(user) });
};

// POST /api/me/password — set or change password (enables manual login).
exports.setPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(401).json({ message: 'Please log in again.' });
  if (user.passwordHash) {
    const ok = typeof currentPassword === 'string' && currentPassword.length <= 128
      && (await bcrypt.compare(currentPassword, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Current password is wrong.' });
  }
  await prisma.user.update({ where: { id: req.userId }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } });
  res.json({ message: 'Password saved. You can now also log in with email + password.' });
};

// GET /api/me/export — download everything as JSON.
exports.exportData = async (req, res) => {
  const [user, tasks, monthlyTasks, goals, dates, notes] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.userId } }),
    prisma.task.findMany({ where: { userId: req.userId } }),
    prisma.monthlyTask.findMany({ where: { userId: req.userId } }),
    prisma.goal.findMany({ where: { userId: req.userId } }),
    prisma.importantDate.findMany({ where: { userId: req.userId } }),
    prisma.note.findMany({ where: { userId: req.userId } }),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="ordexa-export.json"');
  res.json({ exportedAt: new Date().toISOString(), user: publicUser(user), tasks, monthlyTasks, goals, importantDates: dates, notes });
};

// DELETE /api/me — delete account and ALL data (cascade).
exports.deleteMe = async (req, res) => {
  const { confirm } = req.body || {};
  if (confirm !== 'DELETE') return res.status(400).json({ message: 'Type DELETE to confirm.' });
  await prisma.user.delete({ where: { id: req.userId } });
  res.json({ message: 'Account deleted.' });
};

// ---- generic CRUD factory (tasks / goals / dates / notes) ----
function crud(model, pick) {
  return {
    create: async (req, res) => {
      const data = pick(req.body || {});
      if (data.__error) return res.status(400).json({ message: data.__error });
      const row = await prisma[model].create({ data: { ...data, userId: req.userId } });
      res.status(201).json(row);
    },
    update: async (req, res) => {
      if (String(req.params.id).length > 64) return res.status(404).json({ message: 'Not found.' });
      const data = pick(req.body || {}, true);
      if (data.__error) return res.status(400).json({ message: data.__error });
      const { count } = await prisma[model].updateMany({ where: { id: req.params.id, userId: req.userId }, data });
      if (!count) return res.status(404).json({ message: 'Not found.' });
      res.json(await prisma[model].findUnique({ where: { id: req.params.id } }));
    },
    remove: async (req, res) => {
      if (String(req.params.id).length > 64) return res.status(404).json({ message: 'Not found.' });
      const { count } = await prisma[model].deleteMany({ where: { id: req.params.id, userId: req.userId } });
      if (!count) return res.status(404).json({ message: 'Not found.' });
      res.json({ message: 'Deleted.' });
    },
  };
}

const TASK_CATEGORIES = ['Personal', 'Work', 'Health', 'Errands', 'Home', 'Study', 'Finance'];
exports.tasks = crud('task', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) {
    const err = tooLong(b.title, 120, 'Task title');
    if (err) return { __error: err };
    d.title = clean(b.title);
    if (!d.title) return { __error: 'Task title is required.' };
  }
  if (!partial || b.dueDate !== undefined) {
    d.dueDate = clean(b.dueDate);
    if (!validDateStr(d.dueDate)) return { __error: 'Pick a real date between 2000 and 2100.' };
  }
  if (b.category !== undefined) d.category = TASK_CATEGORIES.includes(b.category) ? b.category : 'Personal';
  if (b.priority !== undefined) d.priority = priority(b.priority);
  if (b.timeLabel !== undefined) {
    d.timeLabel = normaliseTime(b.timeLabel);
    if (!d.timeLabel) return { __error: 'Pick a real time (like 6:00 PM), or leave it as Anytime.' };
  }
  if (typeof b.isDone === 'boolean') { d.isDone = b.isDone; d.completedAt = b.isDone ? new Date() : null; }
  return d;
});

exports.goals = crud('goal', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) {
    const err = tooLong(b.title, 120, 'Goal title');
    if (err) return { __error: err };
    d.title = clean(b.title);
    if (!d.title) return { __error: 'Goal title is required.' };
  }
  if (b.category !== undefined) {
    const err = tooLong(b.category, 40, 'Category');
    if (err) return { __error: err };
    d.category = clean(b.category) || 'Personal growth';
  }
  if (b.dueLabel !== undefined) {
    d.dueLabel = clean(b.dueLabel);
    const m = /^Due (.+)$/.exec(d.dueLabel);
    if (d.dueLabel && (!m || !validDateLabel(m[1]))) {
      return { __error: 'Pick a real due date between 2000 and 2100.' };
    }
  }
  if (b.unit !== undefined) {
    const err = tooLong(b.unit, 30, 'Unit');
    if (err) return { __error: err };
    d.unit = clean(b.unit) || 'steps';
  }
  if (b.color !== undefined) {
    if (!/^#[0-9A-Fa-f]{6}$/.test(clean(b.color))) return { __error: 'Pick a colour from the list.' };
    d.color = clean(b.color);
  }
  if (b.current !== undefined) {
    d.current = intIn(b.current, 0, 1000000);
    if (d.current === null) return { __error: 'Done so far must be a whole number between 0 and 10,00,000.' };
  }
  if (b.target !== undefined) {
    d.target = intIn(b.target, 1, 1000000);
    if (d.target === null) return { __error: 'Target must be a whole number between 1 and 10,00,000.' };
  }
  return d;
});

exports.dates = crud('importantDate', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) {
    const err = tooLong(b.title, 120, 'Title');
    if (err) return { __error: err };
    d.title = clean(b.title);
    if (!d.title) return { __error: 'Title is required.' };
  }
  if (!partial || b.dateLabel !== undefined) {
    d.dateLabel = clean(b.dateLabel);
    if (!validDateLabel(d.dateLabel)) return { __error: 'Pick a real date between 2000 and 2100.' };
  }
  if (!partial || b.quarter !== undefined) {
    d.quarter = intIn(b.quarter, 1, 4);
    if (d.quarter === null) return { __error: 'Quarter must be between 1 and 4.' };
  }
  if (b.priority !== undefined) d.priority = priority(b.priority);
  return d;
});

exports.notes = crud('note', (b) => {
  const d = {};
  if (b.title !== undefined) {
    const err = tooLong(b.title, 120, 'Note title');
    if (err) return { __error: err };
    d.title = clean(b.title) || 'Untitled note';
  }
  if (b.body !== undefined) {
    if (String(b.body).length > 20000) {
      return { __error: 'This note is full (20,000 characters). Start a new note to continue.' };
    }
    d.body = sanitiseNoteHtml(b.body);
  }
  if (typeof b.pinned === 'boolean') d.pinned = b.pinned;
  return d;
});

exports.monthlyTasks = crud('monthlyTask', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) {
    const err = tooLong(b.title, 120, 'Task title');
    if (err) return { __error: err };
    d.title = clean(b.title);
    if (!d.title) return { __error: 'Task title is required.' };
  }
  if (!partial || b.month !== undefined) {
    d.month = clean(b.month);
    const m = /^(\d{4})-(\d{2})$/.exec(d.month);
    if (!m || Number(m[1]) < 2000 || Number(m[1]) > 2100 || Number(m[2]) < 1 || Number(m[2]) > 12) {
      return { __error: 'Pick a real month between 2000 and 2100.' };
    }
  }
  if (!partial || b.week !== undefined) {
    d.week = intIn(b.week, 1, 5);
    if (d.week === null) return { __error: 'Week must be between 1 and 5.' };
  }
  if (b.category !== undefined) d.category = TASK_CATEGORIES.includes(b.category) ? b.category : 'Personal';
  if (b.priority !== undefined) d.priority = priority(b.priority);
  if (typeof b.isDone === 'boolean') { d.isDone = b.isDone; d.completedAt = b.isDone ? new Date() : null; }
  return d;
});
