const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, session } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const ROOT = path.join(__dirname, 'app');
const allowed = new Set();           // solo se escribe en rutas que el usuario ha elegido
let win, pending = null, closing = false;
const fileArg = a => a.slice(1).find(x => /\.rfig$/i.test(x) && fs.existsSync(x));
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); const f = fileArg(argv); if (f) sendFile(f); });
function sendFile(f) { try { const p = path.resolve(f); allowed.add(p); win.webContents.send('open-file', { path: p, text: fs.readFileSync(p, 'utf8') }); } catch (e) { dialog.showErrorBox('Rojhius Fig', 'No se ha podido abrir el archivo.\n' + e.message); } }
function create() {
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 980, minHeight: 620, frame: false, fullscreen: true, show: false, backgroundColor: '#2a1533', icon: path.join(ROOT, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.removeMenu();
  win.loadURL('app://fig/index.html');
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => { if (closing) return; e.preventDefault(); win.webContents.send('closing'); setTimeout(() => { closing = true; if (win) win.close(); }, 2500); });
  win.on('closed', () => { win = null; });
}
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (p !== ROOT && !p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(p).toString());
  });
  const ok = new Set(['local-fonts', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler((_w, perm, cb) => cb(ok.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_w, perm) => ok.has(perm));
  pending = fileArg(process.argv);
  create();
});
app.on('window-all-closed', () => app.quit());
ipcMain.handle('ready', () => { if (pending) { sendFile(pending); pending = null; } });
ipcMain.handle('save-dialog', async (_e, { name, ext, label }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: name, filters: [{ name: label, extensions: [ext] }] });
  if (r.canceled) return null; allowed.add(path.resolve(r.filePath)); return path.resolve(r.filePath);
});
ipcMain.handle('folder-dialog', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null; const d = path.resolve(r.filePaths[0]); allowed.add(d); return d;
});
ipcMain.handle('open-dialog', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Rojhius Fig', extensions: ['rfig'] }] });
  if (r.canceled) return null; const p = path.resolve(r.filePaths[0]); allowed.add(p); return { path: p, text: fs.readFileSync(p, 'utf8') };
});
ipcMain.handle('write', (_e, { path: p, data, inFolder }) => {
  let full = path.resolve(p);
  if (inFolder) { if (!allowed.has(full)) throw new Error('Carpeta no autorizada'); full = path.join(full, path.basename(inFolder)); }
  else if (!allowed.has(full)) throw new Error('Ruta no autorizada');
  if (typeof data === 'string') { fs.writeFileSync(full + '.tmp', data); fs.renameSync(full + '.tmp', full); } else fs.writeFileSync(full, Buffer.from(data));
  return full;
});
ipcMain.handle('pdf', async (_e, { svg, w, h }) => {
  const f = path.join(app.getPath('temp'), 'rfig-' + Date.now() + '.html');
  fs.writeFileSync(f, `<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;font-src data:;style-src 'unsafe-inline'"><style>@page{size:${+w}px ${+h}px;margin:0}body{margin:0}svg{display:block}</style>${svg}`);
  const b = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try { await b.loadFile(f); return await b.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 } }); }
  finally { b.destroy(); fs.rmSync(f, { force: true }); }
});
ipcMain.on('win', (_e, a) => { if (!win) return; if (a === 'min') win.minimize(); if (a === 'full') win.setFullScreen(!win.isFullScreen()); if (a === 'close') win.close(); if (a === 'closed-ok') { closing = true; win.close(); } });
ipcMain.on('url', (_e, u) => { if (/^https?:\/\//i.test(u)) shell.openExternal(u); });
