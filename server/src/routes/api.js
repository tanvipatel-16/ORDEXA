// All API routes in one map. Auth routes first, then protected data.
const express = require('express');
const auth = require('../controllers/authController');
const data = require('../controllers/dataController');
const { requireAuth } = require('../middleware/auth');
const {
  loginIpLimiter, loginEmailLimiter, googleLimiter, sensitiveLimiter,
} = require('../middleware/rateLimits');

const router = express.Router();

// Express 4 does not catch rejected promises from async handlers — an
// unhandled rejection can hang or crash the request. Wrap every handler
// so failures reach the central error handler in app.js (generic JSON).
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// API responses carry personal data / tokens: never let a browser or
// proxy cache them.
router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Auth (same as CookedGPT): Google-only signup, manual login if a
// password was set in Settings. Login is limited per IP and per
// IP+email (failed attempts only); Google endpoints per IP.
router.post('/auth/signup', googleLimiter, auth.signupClosed);
router.post('/auth/login', loginIpLimiter, loginEmailLimiter, wrap(auth.login));
router.get('/auth/google', googleLimiter, auth.googleStart);
router.get('/auth/google/callback', googleLimiter, wrap(auth.googleCallback));

// Protected. Sensitive account actions get their own stricter limiter.
router.get('/bootstrap', requireAuth, wrap(data.bootstrap));
router.put('/me', requireAuth, wrap(data.updateMe));
router.post('/me/password', requireAuth, sensitiveLimiter, wrap(data.setPassword));
router.get('/me/export', requireAuth, sensitiveLimiter, wrap(data.exportData));
router.delete('/me', requireAuth, sensitiveLimiter, wrap(data.deleteMe));

for (const [path, c] of [['tasks', data.tasks], ['monthly-tasks', data.monthlyTasks], ['goals', data.goals], ['dates', data.dates], ['notes', data.notes]]) {
  router.post(`/${path}`, requireAuth, wrap(c.create));
  router.put(`/${path}/:id`, requireAuth, wrap(c.update));
  router.delete(`/${path}/:id`, requireAuth, wrap(c.remove));
}

module.exports = router;
