// Express app — API + serves the built React client in production
// (one single Render service, like CookedGPT).
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const api = require('./routes/api');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '256kb' })); // notes cap at 20k chars; huge bodies rejected

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'ORDEXA' }));
app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

const dist = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(dist));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ message: 'Not found.' });
  res.sendFile(path.join(dist, 'index.html'), (err) => {
    if (err) res.status(200).send('ORDEXA API is running. Build the client to see the app.');
  });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

module.exports = app;
