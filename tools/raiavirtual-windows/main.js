// Raia Virtual para Windows. O app do site vai embutido e abre no mesmo endereço do site,
// por isso o login de administrador do virtualsports vale aqui dentro e as salas funcionam igual.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, powerSaveBlocker, protocol, screen, session, shell } = require('electron');
const fs = require('fs'), path = require('path');

const SITE = 'https://virtualsportsresults.com', BASE = SITE + '/raiavirtual/';
const PASTA = path.join(__dirname, 'app');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

// a prova não pode parar quando a janela fica coberta ou minimizada
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.virtualsportsresults.raiavirtual');

const principais = new Set(), telas = new Map();   // telas: id da janela principal -> segunda tela
const prefs = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false };
let acordado = null;

async function local(u) {
  let rel = decodeURIComponent(u.pathname.slice('/raiavirtual/'.length)) || 'index.html';
  if (!path.extname(rel)) rel += '.html';
  const arq = path.normalize(path.join(PASTA, rel));
  if (!arq.startsWith(PASTA + path.sep)) return new Response('', { status: 403 });
  try { return new Response(await fs.promises.readFile(arq), { headers: { 'content-type': TIPOS[path.extname(arq)] || 'application/octet-stream', 'cache-control': 'no-cache' } }); }
  catch { return new Response('Não encontrado', { status: 404 }); }
}

function comum(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { e.preventDefault(); w.setFullScreen(!w.isFullScreen()); } });
  w.webContents.on('select-bluetooth-device', (e, lista, cb) => { e.preventDefault(); escolheBt(w, lista, cb); });
}

function abrePrincipal() {
  const w = new BrowserWindow({ width: 1366, height: 820, minWidth: 800, minHeight: 540, backgroundColor: '#7fa9b8', title: 'Raia Virtual', webPreferences: prefs });
  principais.add(w); comum(w); w.maximize(); w.loadURL(BASE);
  w.on('page-title-updated', e => e.preventDefault());
  w.on('closed', () => { principais.delete(w); for (const [id, t] of telas) if (t.dona === w && !t.isDestroyed()) t.close(); });
  return w;
}

/* segunda tela: tela cheia no outro monitor; com um monitor só, abre em janela comum */
const outroMonitor = dona => { const aqui = screen.getDisplayMatching(dona.getBounds()); return screen.getAllDisplays().find(d => d.id !== aqui.id) || null; };
function abreTela2(dona, id) {
  const velha = telas.get(id); if (velha && !velha.isDestroyed()) return velha.focus();
  const m = outroMonitor(dona), b = m?.bounds;
  const t = new BrowserWindow({ ...(b ? { x: b.x, y: b.y, width: b.width, height: b.height, frame: false } : { width: 1280, height: 720 }), show: false, useContentSize: true, backgroundColor: '#06202e', title: 'Raia Virtual, transmissão', webPreferences: prefs });
  t.dona = dona; telas.set(id, t); comum(t); t.setMenu(null); t.on('page-title-updated', e => e.preventDefault());
  t.once('ready-to-show', () => { t.showInactive(); if (b) { t.setBounds(b); t.setFullScreen(true); } dona.focus(); });
  t.on('closed', () => { if (telas.get(id) === t) telas.delete(id); if (!telas.size && acordado !== null) { powerSaveBlocker.stop(acordado); acordado = null; } });
  if (acordado === null) acordado = powerSaveBlocker.start('prevent-display-sleep');
  t.loadURL(BASE + '?tela=' + encodeURIComponent(id));
  if (!m) dialog.showMessageBox(dona, { type: 'info', title: 'Segunda tela', message: 'Só encontrei um monitor.', detail: 'A transmissão abriu em uma janela. Para usar dois monitores, conecte o segundo, pressione Windows + P e escolha Estender. Depois feche e abra a segunda tela.', buttons: ['Entendi'] });
}
ipcMain.on('tela2', (e, id) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && principais.has(w) && /^[a-z0-9]{1,20}$/.test(id)) abreTela2(w, id); });

/* lista de ergômetros por Bluetooth */
let bt = null;
function escolheBt(dona, lista, cb) {
  const itens = () => bt.lista.map(d => ({ id: d.deviceId, nome: d.deviceName || 'Aparelho sem nome' }));
  if (bt && bt.dona === dona && !bt.fim) { bt.lista = lista; bt.cb = cb; if (bt.pronto) bt.j.webContents.send('lista', itens()); return; }
  const j = new BrowserWindow({ parent: dona, modal: true, width: 420, height: 440, useContentSize: true, resizable: false, minimizable: false, maximizable: false, title: 'Conectar ergômetro', webPreferences: { preload: path.join(__dirname, 'escolhe-preload.js') } });
  const meu = bt = { dona, j, cb, lista, pronto: false, fim: false, envia: () => j.webContents.send('lista', itens()) };
  j.setMenu(null); j.loadFile(path.join(__dirname, 'escolhe.html'));
  j.on('closed', () => { if (!meu.fim) { meu.fim = true; meu.cb(''); } });
}
ipcMain.on('bt-pronto', e => { if (bt && !bt.fim && e.sender === bt.j.webContents) { bt.pronto = true; bt.envia(); } });
ipcMain.on('bt-escolhe', (e, id) => { if (!bt || bt.fim || e.sender !== bt.j.webContents) return; bt.fim = true; bt.cb(bt.lista.some(d => d.deviceId === id) ? id : ''); bt.j.close(); });

const foco = () => { const w = BrowserWindow.getFocusedWindow(); return principais.has(w) ? w : [...principais][0]; };
const clicaTela2 = () => foco()?.webContents.executeJavaScript("document.querySelector('.b-tela2').click()", true).catch(() => {});
function pagina(url, titulo) { const w = new BrowserWindow({ width: 1000, height: 800, title: titulo, webPreferences: { preload: undefined } }); w.setMenu(null); comum(w); w.loadURL(url); }
function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Arquivo', submenu: [{ label: 'Nova janela', accelerator: 'Ctrl+N', click: abrePrincipal }, { type: 'separator' }, { label: 'Sair', role: 'quit' }] },
    { label: 'Transmissão', submenu: [{ label: 'Abrir ou fechar a segunda tela', accelerator: 'Ctrl+T', click: clicaTela2 }, { type: 'separator' }, { label: 'Atalhos do teclado', click: () => dialog.showMessageBox(foco(), { type: 'info', title: 'Atalhos', message: 'Atalhos durante a prova', detail: 'A  Automática\nD  Drone\nT  Topo\nL  Lateral\nC  Competidor\nF  Chegada\nO  Orbital, uma volta de 360º na câmera atual\n1 a 6  Competidor de cada raia\n\nF11  Tela cheia\nCtrl+T  Abrir ou fechar a segunda tela', buttons: ['Fechar'] }) }] },
    { label: 'virtualsports', submenu: [{ label: 'Entrar como administrador', click: () => pagina(SITE + '/admin', 'virtualsports') }] },
    { label: 'Exibir', submenu: [{ label: 'Tela cheia (F11)', click: () => { const w = foco(); w?.setFullScreen(!w.isFullScreen()); } }, { label: 'Recarregar', accelerator: 'Ctrl+R', click: () => foco()?.reload() }, { label: 'Ferramentas técnicas', accelerator: 'Ctrl+Shift+I', click: () => foco()?.webContents.toggleDevTools() }] },
    { label: 'Ajuda', submenu: [{ label: 'Diagnóstico deste computador', click: () => pagina(BASE + 'diagnostico', 'Diagnóstico') }, { label: 'Sobre', click: () => dialog.showMessageBox(foco(), { type: 'info', title: 'Sobre', message: 'Raia Virtual ' + app.getVersion(), detail: 'Mapa: colaboradores do OpenStreetMap.\nRelevo: Terrain Tiles (SRTM). Corpos: MakeHuman. Motor 3D: three.js.', buttons: ['Fechar'] }) }] }]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = foco(); if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('https', req => { const u = new URL(req.url); return u.origin === SITE && u.pathname.startsWith('/raiavirtual/') ? local(u) : net.fetch(req, { bypassCustomProtocolHandlers: true }); });
    menu(); abrePrincipal();
  });
  app.on('window-all-closed', () => app.quit());
}
module.exports = { principais, telas };
