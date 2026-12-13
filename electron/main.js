// 논문 대조 읽기 — 내려받아 쓰는 프로그램판(Electron).
const { app, BrowserWindow, protocol, net, ipcMain, shell } = require('electron');
const path = require('path'), fs = require('fs/promises'), os = require('os');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const READABLE = /\.(pdf|txt|md|jpe?g|png|webp)$/i;   // 화면이 읽을 수 있는 파일 종류. 쓰기·삭제 기능은 없다.
const expand = p => path.resolve(String(p).replace(/^~(?=$|[\\/])/, os.homedir()));
const fail = e => { throw new Error((e && e.code ? e.code : 'EIO') + ': ' + (e && e.message || e)); };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

ipcMain.on('pr:info', e => { e.returnValue = { platform: process.platform, homedir: os.homedir() }; });
ipcMain.handle('pr:readdir', async (_e, p) => {
  try { return (await fs.readdir(expand(p), { withFileTypes: true })).map(d => ({ name: d.name, isFile: d.isFile(), isDirectory: d.isDirectory(), isSymbolicLink: d.isSymbolicLink() })); }
  catch (e) { fail(e); }
});
ipcMain.handle('pr:exists', async (_e, p) => fs.access(expand(p)).then(() => true, () => false));
ipcMain.handle('pr:readFile', async (_e, p) => {
  const f = expand(p);
  if (!READABLE.test(f)) fail({ code: 'EPERM', message: 'not a paper file' });
  try { if ((await fs.stat(f)).size > 300 * 1024 * 1024) fail({ code: 'EFBIG', message: 'file too large' }); return new Uint8Array(await fs.readFile(f)); }
  catch (e) { fail(e); }
});
ipcMain.handle('pr:api', async (_e, body, headers) => {
  const h = Object.assign({}, headers); delete h['anthropic-dangerous-direct-browser-access'];
  const r = await net.fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: h, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
});

function createWindow() {
  const win = new BrowserWindow({ width: 1280, height: 860, minWidth: 380, minHeight: 500, title: '논문 대조 읽기',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://reader/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.loadURL('app://reader/index.html');
  if (process.env.PR_SMOKE) win.webContents.once('did-finish-load', async () => {     // 자체 점검용
    const out = await win.webContents.executeJavaScript(`(async()=>{ const d=await claude.use('desktop'); const list=await d.fs.readdir(await d.os.homedir());
      const pdf=await pdfOpen(new File([await d.fs.readFile(${JSON.stringify(process.env.PR_SMOKE)})],'s.pdf')).then(doc=>pdfText(doc)).catch(e=>'ERR '+e.message);
      return JSON.stringify({standalone:!!window.__standalone,entries:list.length,keyBtn:!!document.getElementById('keyBtn'),pdf:String(pdf).slice(0,40)}); })()`).catch(e => 'ERR ' + e.message);
    console.log('SMOKE ' + out); app.quit();
  });
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    let p = decodeURIComponent(new URL(req.url).pathname); if (p === '/' || p === '') p = '/index.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(f).toString());
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
