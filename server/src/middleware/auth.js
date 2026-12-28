// Auth guard — verifies the JWT and attaches req.userId.
// Every protected route uses this, and every query filters by userId.
const { verifyToken } = require('../utils/helpers');

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || token.length > 2048) return res.status(401).json({ message: 'Please log in.' });
  try {
    const payload = verifyToken(token);
    // Purpose tokens (e.g. OAuth state) are never login sessions.
    if (!payload.userId || payload.purpose) throw new Error('Not a login token.');
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}

module.exports = { requireAuth };
