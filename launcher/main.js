const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let pythonServer = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 950,
    minWidth: 1100,
    minHeight: 700,
    icon: path.join(__dirname, 'icon.ico'),
    title: 'Satisfactory Seed Generator',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    show: false
  });

  // Load the local index.html
  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function startPythonServer() {
  // Find python executable
  const pythonExe = process.platform === 'win32' ? 'python.exe' : 'python3';
  
  // Start python HTTP server in the parent directory (where index.html lives)
  const serverDir = path.join(__dirname, '..');
  
  pythonServer = spawn(pythonExe, ['-m', 'http.server', '8765'], {
    cwd: serverDir,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  pythonServer.stdout.on('data', (data) => {
    console.log('[Server]', data.toString().trim());
  });

  pythonServer.stderr.on('data', (data) => {
    console.error('[Server Error]', data.toString().trim());
  });

  pythonServer.on('close', (code) => {
    console.log(`Python server exited with code ${code}`);
  });

  return pythonServer;
}

function stopPythonServer() {
  if (pythonServer) {
    pythonServer.kill();
    pythonServer = null;
  }
}

app.whenReady().then(() => {
  // Start the Python server
  startPythonServer();

  // Wait a moment for server to start, then create window
  setTimeout(createWindow, 1000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  stopPythonServer();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  stopPythonServer();
});

// Handle icon conversion for Windows .ico
ipcMain.handle('get-icon', async () => {
  const iconPath = path.join(__dirname, 'icon.ico');
  if (fs.existsSync(iconPath)) {
    const data = fs.readFileSync(iconPath);
    return `data:image/x-icon;base64,${data.toString('base64')}`;
  }
  return null;
});