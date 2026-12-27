// Authentication — same system as CookedGPT final:
//  * Sign up ONLY with Google (manual signup closed, 403)
//  * Login with Google OR email+password (password set in Settings)
//  * Forgot password with hashed, expiring reset token
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { signToken, verifyToken, publicUser, seedWelcome, sendResetEmail, sha256 } = require('../utils/helpers');

const baseUrl = (req) => (process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// POST /api/auth/signup — closed on purpose, exactly like CookedGPT.
exports.signupClosed = (req, res) =>
  res.status(403).json({ message: 'Sign up with Google — manual signup is closed.' });

// GET /api/auth/google — start Google sign-in.
exports.googleStart = (req, res) => {
  if (!googleConfigured()) {
    return res.status(200).send(page('Google login is not set up yet', 'The site owner still needs to add the Google keys in Render Environment. Please try again later.'));
  }
  const state = signToken({ id: 'oauth-state' }); // short-lived CSRF state (signed)
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${baseUrl(req)}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
};

// GET /api/auth/google/callback — Google sends the user back here.
exports.googleCallback = async (req, res) => {
  const fail = () => res.redirect(`${baseUrl(req)}/?auth=failed`);
  try {
    const { code, state } = req.query;
    if (!code || !state) return fail();
    verifyToken(state); // throws if tampered/expired
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${baseUrl(req)}/api/auth/google/callback`,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) return fail();
    const { access_token } = await tokenRes.json();
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) return fail();
    const info = await infoRes.json();
    if (!info.email || info.email_verified !== true) return fail();

    let user = await prisma.user.findFirst({ where: { OR: [{ googleId: info.sub }, { email: info.email }] } });
    if (!user) {
      user = await prisma.user.create({
        data: { name: info.name || info.email.split('@')[0], email: info.email, googleId: info.sub, avatarUrl: info.picture || null },
      });
      await seedWelcome(user.id);
    } else if (!user.googleId) {
      user = await prisma.user.update({ where: { id: user.id }, data: { googleId: info.sub, avatarUrl: user.avatarUrl || info.picture || null } });
    }
    res.redirect(`${baseUrl(req)}/auth/callback?token=${signToken(user)}`);
  } catch {
    return fail();
  }
};

// POST /api/auth/login — email + password (only if a password was set).
exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  const generic = () => res.status(401).json({ message: 'Invalid email or password.' });
  if (!email || !password) return generic();
  const user = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
  if (!user || !user.passwordHash) return generic();
  const ok = await bcrypt.compare(String(password), user.passwordHash);
  if (!ok) return generic();
  res.json({ token: signToken(user), user: publicUser(user) });
};

// POST /api/auth/forgot — always the same generic answer.
exports.forgot = async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  const generic = { message: 'If that email has an ORDEXA account with a password, a reset link is on its way.' };
  try {
    const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
    if (user && user.passwordHash) {
      const raw = crypto.randomBytes(32).toString('hex');
      await prisma.user.update({
        where: { id: user.id },
        data: { resetTokenHash: sha256(raw), resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
      await sendResetEmail(user.email, `${baseUrl(req)}/?reset=${raw}`);
    }
  } catch (err) { console.error(`[auth] forgot-password failed: ${err.name || 'error'}`); /* stay generic */ }
  res.json(generic);
};

// POST /api/auth/reset — set a new password from the emailed link.
exports.reset = async (req, res) => {
  const { token, password } = req.body || {};
  if (!token || !password || String(password).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters.' });
  }
  const user = await prisma.user.findFirst({ where: { resetTokenHash: sha256(String(token)) } });
  if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt < new Date()) {
    return res.status(400).json({ message: 'That reset link expired. Please request a new one.' });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(String(password), 10), resetTokenHash: null, resetTokenExpiresAt: null },
  });
  res.json({ message: 'Password updated. You can log in now.' });
};

function page(title, body) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>ORDEXA</title></head>
<body style="font-family:system-ui;background:#F5F1EA;color:#2F3A3A;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px">
<div style="background:#fff;border-radius:24px;padding:36px;max-width:420px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.08)">
<h2 style="margin:0 0 10px">${title}</h2><p style="color:#6B7A70">${body}</p>
<a href="/" style="display:inline-block;margin-top:14px;background:#1E2422;color:#fff;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:600">Back to ORDEXA</a>
</div></body></html>`;
}
