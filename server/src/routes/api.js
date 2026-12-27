// All API routes in one map. Auth routes first, then protected data.
const express = require('express');
const rateLimit = require('express-rate-limit');
const auth = require('../controllers/authController');
const data = require('../controllers/dataController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

// Auth (same as CookedGPT)
router.post('/auth/signup', auth.signupClosed);
router.post('/auth/login', loginLimiter, auth.login);
router.get('/auth/google', auth.googleStart);
router.get('/auth/google/callback', auth.googleCallback);
router.post('/auth/forgot', loginLimiter, auth.forgot);
router.post('/auth/reset', loginLimiter, auth.reset);

// Protected
router.get('/bootstrap', requireAuth, data.bootstrap);
router.put('/me', requireAuth, data.updateMe);
router.post('/me/password', requireAuth, data.setPassword);
router.get('/me/export', requireAuth, data.exportData);
router.delete('/me', requireAuth, data.deleteMe);

for (const [path, c] of [['tasks', data.tasks], ['goals', data.goals], ['dates', data.dates], ['notes', data.notes]]) {
  router.post(`/${path}`, requireAuth, c.create);
  router.put(`/${path}/:id`, requireAuth, c.update);
  router.delete(`/${path}/:id`, requireAuth, c.remove);
}

module.exports = router;
