// Authentication — same system as CookedGPT final:
//  * Sign up ONLY with Google (manual signup closed, 403)
//  * Login with Google OR email+password (password set in Settings)
const bcrypt = require('bcryptjs');
const prisma = require('../config/db');
const { signToken, signOAuthState, verifyOAuthState, publicUser, seedWelcome } = require('../utils/helpers');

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
  const state = signOAuthState(); // 10-minute signed CSRF state, not a login token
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
    if (typeof code !== 'string' || typeof state !== 'string') return fail();
    if (!code || code.length > 512 || !state || state.length > 1024) return fail();
    verifyOAuthState(state); // throws if tampered/expired/wrong purpose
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
    const safeName = String(info.name || info.email.split('@')[0]).slice(0, 60);
    const safeAvatar = typeof info.picture === 'string' && info.picture.startsWith('https://')
      ? info.picture.slice(0, 512) : null;

    let user = await prisma.user.findFirst({ where: { OR: [{ googleId: info.sub }, { email: info.email }] } });
    if (!user) {
      user = await prisma.user.create({
        data: { name: safeName, email: info.email, googleId: info.sub, avatarUrl: safeAvatar },
      });
      await seedWelcome(user.id);
    } else if (!user.googleId) {
      user = await prisma.user.update({ where: { id: user.id }, data: { googleId: info.sub, avatarUrl: user.avatarUrl || safeAvatar } });
    }
    res.redirect(`${baseUrl(req)}/auth/callback?token=${signToken(user)}`);
  } catch {
    return fail();
  }
};

// POST /api/auth/login — email + password (only if a password was set).
// One generic error for every failure, and a dummy bcrypt compare when
// the account does not exist, so responses reveal neither whether an
// email is registered nor (by timing) whether it has a password.
const DUMMY_HASH = bcrypt.hashSync('ordexa-dummy-password-for-timing', 10);
exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  const generic = () => res.status(401).json({ message: 'Invalid email or password.' });
  if (typeof email !== 'string' || typeof password !== 'string') return generic();
  if (!email || !password || email.length > 254 || password.length > 128) return generic();
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) return generic();
  res.json({ token: signToken(user), user: publicUser(user) });
};

function page(title, body) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>ORDEXA</title></head>
<body style="font-family:system-ui;background:#F5F1EA;color:#2F3A3A;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px">
<div style="background:#fff;border-radius:24px;padding:36px;max-width:420px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.08)">
<h2 style="margin:0 0 10px">${title}</h2><p style="color:#6B7A70">${body}</p>
<a href="/" style="display:inline-block;margin-top:14px;background:#1E2422;color:#fff;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:600">Back to ORDEXA</a>
</div></body></html>`;
}
