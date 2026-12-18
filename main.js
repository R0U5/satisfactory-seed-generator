const { app, BrowserWindow } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');

function log(msg) {
  try {
    const p = path.join(app.getPath('userData'), 'launcher.log');
    fs.appendFileSync(p, `[${new Date().toISOString()}] ${msg}\n`);
  } catch {}
}

let mainWindow = null;
let server = null;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      try {
        let urlPath = decodeURIComponent(req.url.split('?')[0]);
        if (urlPath === '/') urlPath = '/index.html';
        const filePath = path.join(rootDir, urlPath);
        // Prevent path traversal
        if (!filePath.startsWith(rootDir)) {
          res.writeHead(403); res.end('Forbidden'); return;
        }
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          res.writeHead(404); res.end('Not found'); return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } catch (e) {
        res.writeHead(500); res.end('Server error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve(port);
    });
  });
}

async function createWindow() {
  try {
    log('createWindow start');
    const rootDir = app.isPackaged ? app.getAppPath() : __dirname;
    log('rootDir=' + rootDir);
    log('isPackaged=' + app.isPackaged);
    const port = await startStaticServer(rootDir);
    log('server on port ' + port);

    mainWindow = new BrowserWindow({
      width: 1400,
      height: 950,
      minWidth: 1100,
      minHeight: 700,
      icon: path.join(__dirname, 'icon.ico'),
      title: 'Satisfactory Seed Generator',
      backgroundColor: '#0b0e14',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
      show: false,
    });

    mainWindow.loadURL(`http://127.0.0.1:${port}/index.html`);
    mainWindow.webContents.on('did-fail-load', (_e, code, desc) => log('did-fail-load ' + code + ' ' + desc));
    mainWindow.webContents.on('did-finish-load', () => log('did-finish-load'));

    mainWindow.once('ready-to-show', () => { log('ready-to-show'); mainWindow.show(); });
    mainWindow.on('closed', () => { mainWindow = null; log('window closed'); });
  } catch (e) {
    log('ERROR ' + (e && e.stack || e));
    throw e;
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  log('window-all-closed');
  if (server) { try { server.close(); } catch {} }
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  log('before-quit');
  if (server) { try { server.close(); } catch {} }
});

app.on('quit', (_e, code) => {
  log('quit code=' + code);
});

process.on('uncaughtException', (err) => {
  log('uncaughtException ' + (err && err.stack || err));
});

process.on('unhandledRejection', (err) => {
  log('unhandledRejection ' + (err && err.stack || err));
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
