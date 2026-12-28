// Rate limits — friendly JSON 429s, generous for normal use, strict on auth.
// Counters live in memory: they reset when the server restarts and assume a
// single server instance (true on Render free tier). That is a deliberate,
// documented trade-off — see SECURITY.md.
const rateLimit = require('express-rate-limit');

const friendly = (message) => (req, res) => res.status(429).json({ message });
const TOO_MANY = 'Too many requests. Please wait a few minutes and try again.';
const TOO_MANY_LOGINS = 'Too many login attempts. Please wait 15 minutes and try again.';

// Normalise an IP for use in a limit key. IPv6 addresses are grouped by
// their /64 prefix so one user cannot dodge a limit by rotating the last
// half of their address; IPv4-mapped IPv6 is unwrapped.
function ipKey(req) {
  let ip = String(req.ip || 'unknown');
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (ip.includes(':')) ip = ip.split(':').slice(0, 4).join(':') + '::/64';
  return ip;
}

const base = {
  standardHeaders: true, // RateLimit-* headers so clients can back off
  legacyHeaders: false,
};

// General API traffic: 300 requests / 15 min per IP. Normal app use
// (bootstrap + edits) is far below this; scripts hammering the API are not.
const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 300,
  keyGenerator: ipKey,
  handler: friendly(TOO_MANY),
});

// Login, per IP: only failed attempts count, so a real user who logs in
// fine is never locked out by their own successes.
const loginIpLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 30,
  skipSuccessfulRequests: true,
  keyGenerator: ipKey,
  handler: friendly(TOO_MANY_LOGINS),
});

// Login, per IP + email: stops password-guessing against one account even
// from a shared/NAT address, without locking the account for everyone else.
const loginEmailLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase().slice(0, 254)
      : '';
    return `${ipKey(req)}|${email}`;
  },
  handler: friendly(TOO_MANY_LOGINS),
});

// Google sign-in start/callback: redirects, so a lower cap is plenty.
const googleLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: ipKey,
  handler: friendly(TOO_MANY),
});

// Sensitive account actions (set password, export, delete): per IP + user.
const sensitiveLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => `${ipKey(req)}|${req.userId || 'anon'}`,
  handler: friendly(TOO_MANY),
});

module.exports = { apiLimiter, loginIpLimiter, loginEmailLimiter, googleLimiter, sensitiveLimiter };
