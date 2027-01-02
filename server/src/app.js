// Express app — API + serves the built React client in production
// (one single Render service, like CookedGPT).
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const api = require('./routes/api');
const { apiLimiter } = require('./middleware/rateLimits');
const ogImage = require('./ogImage');

const app = express();
const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER);
// Behind Render's proxy: trust exactly one hop so req.ip (rate limits) and
// req.protocol are the real client's, not the proxy's.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers. CSP is tuned for this app: React bundle + inline styles
// (React style props), Google profile photos, same-origin API. Google login
// is a top-level redirect, which CSP does not block. Inline scripts and
// event handlers are blocked, which also neutralises any HTML that ever
// sneaks into a note.
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false, // exact directives below, nothing implicit
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"], // no inline event handlers, ever
      styleSrc: ["'self'", "'unsafe-inline'"], // React inline style props
      imgSrc: ["'self'", 'data:', 'https://*.googleusercontent.com'], // Google avatar
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'data:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'", 'https://accounts.google.com'],
      frameAncestors: ["'none'"], // nobody may frame ORDEXA (clickjacking)
      ...(isProd ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  frameguard: { action: 'deny' }, // X-Frame-Options, for older browsers
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  // HSTS only in production (HTTPS); sending it from a local http dev
  // server would break local development.
  hsts: isProd ? { maxAge: 15552000, includeSubDomains: true, preload: false } : false,
  crossOriginEmbedderPolicy: false, // not needed; would block Google avatar
}));
// Helmet does not set Permissions-Policy; ORDEXA needs none of these APIs.
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  next();
});

// CORS: the app is same-origin in production (server serves the client),
// so cross-origin browser access is only for local Vite dev and the real
// site origin. No cookies are used (Bearer token), so credentials stay off.
const allowedOrigins = new Set([
  process.env.APP_BASE_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean).map((o) => o.replace(/\/$/, '')));
app.use(cors({
  origin(origin, cb) {
    // No Origin header = same-origin or non-browser client; allow.
    cb(null, !origin || allowedOrigins.has(origin));
  },
}));

// Body size cap: notes cap at 20k chars, so 256kb is generous headroom
// while rejecting huge bodies before they cost memory.
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'ORDEXA' }));
app.use('/api', apiLimiter, api);
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

// SEO: explicit robots/sitemap (overrides any platform default)
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://ordexa.creativeinfo.store/sitemap.xml\n');
});
app.get('/sitemap.xml', (req, res) => {
  const urls = ['/', '/contact', '/privacy', '/terms']
    .map((u) => `  <url><loc>https://ordexa.creativeinfo.store${u}</loc><changefreq>weekly</changefreq></url>`)
    .join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
});
// 1200x630 social-share preview image.
app.get('/og-image.jpg', (req, res) => {
  res.type('image/jpeg').set('Cache-Control', 'public, max-age=86400').send(ogImage);
});

const dist = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(dist, {
  setHeaders(res, filePath) {
    // Hashed Vite assets can cache forever; index.html must not, so users
    // always get the newest client after a deploy.
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  },
}));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ message: 'Not found.' });
  res.sendFile(path.join(dist, 'index.html'), (err) => {
    if (err) res.status(200).send('ORDEXA API is running. Build the client to see the app.');
  });
});

// Central error handler: friendly JSON only — never stack traces, SQL, or
// internal details. Detail stays in the server log (name + message only,
// never request bodies, tokens, or passwords).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'That is too large to save. Please shorten it and try again.' });
  }
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({ message: 'Invalid request.' });
  }
  if (err.code === 'P2025') { // Prisma: record not found
    return res.status(404).json({ message: 'Not found.' });
  }
  console.error('Server error:', err.name, '-', err.message);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
