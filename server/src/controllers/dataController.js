// All user data: profile/settings, tasks, goals, important dates, notes.
// PRIVACY RULE: every single query filters by req.userId.
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { publicUser } = require('../utils/helpers');

const clean = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const PRIORITIES = ['High', 'Medium', 'Low'];
const priority = (v) => (PRIORITIES.includes(v) ? v : 'Low');

// GET /api/bootstrap — everything the app needs after login, one call.
exports.bootstrap = async (req, res) => {
  const [user, tasks, goals, dates, notes] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.userId } }),
    prisma.task.findMany({ where: { userId: req.userId }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }] }),
    prisma.goal.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'asc' } }),
    prisma.importantDate.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'asc' } }),
    prisma.note.findMany({ where: { userId: req.userId }, orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }] }),
  ]);
  if (!user) return res.status(401).json({ message: 'Please log in again.' });
  res.json({ user: publicUser(user), tasks, goals, dates, notes });
};

// PUT /api/me — profile + settings (whitelisted fields only).
exports.updateMe = async (req, res) => {
  const b = req.body || {};
  const data = {};
  if (b.name !== undefined) data.name = clean(b.name, 100) || 'Friend';
  if (['Pebble', 'Sunny', 'Sprout', 'Cloud', 'Drop', 'Bloom'].includes(b.character)) data.character = b.character;
  if (['Light', 'Warm', 'Dark'].includes(b.appearance)) data.appearance = b.appearance;
  if (b.timezone !== undefined) data.timezone = clean(b.timezone, 60);
  if (b.language !== undefined) data.language = clean(b.language, 60);
  for (const k of ['keepNotesPrivate', 'characterReactions', 'reminderDaily', 'reminderWeekly', 'reminderDeadline']) {
    if (typeof b[k] === 'boolean') data[k] = b[k];
  }
  const user = await prisma.user.update({ where: { id: req.userId }, data });
  res.json({ user: publicUser(user) });
};

// POST /api/me/password — set or change password (enables manual login).
exports.setPassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters.' });
  }
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (user.passwordHash) {
    const ok = currentPassword && (await bcrypt.compare(String(currentPassword), user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Current password is wrong.' });
  }
  await prisma.user.update({ where: { id: req.userId }, data: { passwordHash: await bcrypt.hash(String(newPassword), 10) } });
  res.json({ message: 'Password saved. You can now also log in with email + password.' });
};

// GET /api/me/export — download everything as JSON.
exports.exportData = async (req, res) => {
  const [user, tasks, goals, dates, notes] = await Promise.all([
    prisma.user.findUnique({ where: { id: req.userId } }),
    prisma.task.findMany({ where: { userId: req.userId } }),
    prisma.goal.findMany({ where: { userId: req.userId } }),
    prisma.importantDate.findMany({ where: { userId: req.userId } }),
    prisma.note.findMany({ where: { userId: req.userId } }),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="ordexa-export.json"');
  res.json({ exportedAt: new Date().toISOString(), user: publicUser(user), tasks, goals, importantDates: dates, notes });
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
      const data = pick(req.body || {}, true);
      if (data.__error) return res.status(400).json({ message: data.__error });
      const { count } = await prisma[model].updateMany({ where: { id: req.params.id, userId: req.userId }, data });
      if (!count) return res.status(404).json({ message: 'Not found.' });
      res.json(await prisma[model].findUnique({ where: { id: req.params.id } }));
    },
    remove: async (req, res) => {
      const { count } = await prisma[model].deleteMany({ where: { id: req.params.id, userId: req.userId } });
      if (!count) return res.status(404).json({ message: 'Not found.' });
      res.json({ message: 'Deleted.' });
    },
  };
}

exports.tasks = crud('task', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) { d.title = clean(b.title); if (!d.title) return { __error: 'Task title is required.' }; }
  if (!partial || b.dueDate !== undefined) {
    d.dueDate = clean(b.dueDate, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dueDate)) return { __error: 'Pick a date.' };
  }
  if (b.category !== undefined) d.category = clean(b.category, 40) || 'Personal';
  if (b.priority !== undefined) d.priority = priority(b.priority);
  if (b.timeLabel !== undefined) d.timeLabel = clean(b.timeLabel, 20) || 'Anytime';
  if (typeof b.isDone === 'boolean') { d.isDone = b.isDone; d.completedAt = b.isDone ? new Date() : null; }
  return d;
});

exports.goals = crud('goal', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) { d.title = clean(b.title); if (!d.title) return { __error: 'Goal title is required.' }; }
  if (b.category !== undefined) d.category = clean(b.category, 40) || 'Personal growth';
  if (b.dueLabel !== undefined) d.dueLabel = clean(b.dueLabel, 40);
  if (b.unit !== undefined) d.unit = clean(b.unit, 30) || 'steps';
  if (b.color !== undefined) d.color = clean(b.color, 20);
  if (b.current !== undefined) d.current = Math.max(0, parseInt(b.current, 10) || 0);
  if (b.target !== undefined) d.target = Math.max(1, parseInt(b.target, 10) || 1);
  return d;
});

exports.dates = crud('importantDate', (b, partial) => {
  const d = {};
  if (!partial || b.title !== undefined) { d.title = clean(b.title); if (!d.title) return { __error: 'Title is required.' }; }
  if (!partial || b.dateLabel !== undefined) { d.dateLabel = clean(b.dateLabel, 20); if (!d.dateLabel) return { __error: 'Date is required.' }; }
  if (!partial || b.quarter !== undefined) d.quarter = Math.min(4, Math.max(1, parseInt(b.quarter, 10) || 1));
  if (b.priority !== undefined) d.priority = priority(b.priority);
  return d;
});

exports.notes = crud('note', (b) => {
  const d = {};
  if (b.title !== undefined) d.title = clean(b.title, 200) || 'Untitled note';
  if (b.body !== undefined) d.body = String(b.body).slice(0, 50000);
  if (typeof b.pinned === 'boolean') d.pinned = b.pinned;
  return d;
});
