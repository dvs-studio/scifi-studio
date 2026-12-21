'use strict';

const express = require('express');
const path = require('node:path');

const app = express();
const root = __dirname;
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

app.disable('x-powered-by');

// Explicitly serve the active runtime directories so dot-prefixed /.js/ works
// without exposing unrelated dotfiles or historical archives under /backup.
app.use('/.js', express.static(path.join(root, '.js'), { dotfiles: 'allow', index: false }));
app.use('/app', express.static(path.join(root, 'app'), { index: false }));
app.use('/contents', express.static(path.join(root, 'contents'), { index: false }));
app.use('/gallery', express.static(path.join(root, 'gallery'), { index: false }));

const rootFiles = new Set(['index.html', 'header.html', 'footer.html', 'logo.svg']);
app.get('/:file', (req, res, next) => {
  if (!rootFiles.has(req.params.file)) return next();
  return res.sendFile(path.join(root, req.params.file));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(root, 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

app.listen(port, host, () => {
  console.log(`Sci-Fi Designer Studio listening on http://${host}:${port}`);
});
