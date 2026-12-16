// Aplicativo desktop (Windows) do Checklist Digital.
// Carrega a mesma interface do app (pasta app/, copiada de www/) por um
// protocolo próprio "app://", para que as rotas do Angular, o localStorage e
// o IndexedDB (fotos das OS) funcionem como no navegador.
const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const WEB_ROOT = path.join(__dirname, 'app');
const START_URL = 'app://checklist/';

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, supportFetchAPI: true, corsEnabled: true } }
]);

function resolverArquivo(requestUrl) {
  const { pathname } = new URL(requestUrl);
  const relativo = decodeURIComponent(pathname).replace(/^\/+/, '');
  const alvo = path.normalize(path.join(WEB_ROOT, relativo));
  // Impede sair da pasta do app; rotas do Angular (sem arquivo) recebem o index.html.
  if (alvo.startsWith(WEB_ROOT) && relativo && fs.existsSync(alvo) && fs.statSync(alvo).isFile()) {
    return alvo;
  }
  return path.join(WEB_ROOT, 'index.html');
}

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 600,
    title: 'Checklist Digital',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Janelas em branco/blob são usadas para imprimir OS e abrir PDFs; links externos vão para o navegador.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url === '' || url === 'about:blank' || url.startsWith('blob:') || url.startsWith('app:')) {
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true } };
    }
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  // Abre maximizada (ocupando a tela toda); só mostra depois de maximizar para não "piscar" pequena.
  janela.once('ready-to-show', () => {
    janela.maximize();
    janela.show();
  });

  // Janelas de impressão/PDF também abrem maximizadas.
  janela.webContents.on('did-create-window', (filha) => {
    filha.maximize();
    ativarTelaCheia(filha);
  });

  ativarTelaCheia(janela);
  void janela.loadURL(START_URL);
}

// F11 alterna a tela cheia (sem barra de título e sem barra de tarefas); Esc sai dela.
function ativarTelaCheia(janela) {
  janela.webContents.on('before-input-event', (evento, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      janela.setFullScreen(!janela.isFullScreen());
      evento.preventDefault();
    } else if (input.key === 'Escape' && janela.isFullScreen()) {
      janela.setFullScreen(false);
    }
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [janela] = BrowserWindow.getAllWindows();
    if (janela) {
      if (janela.isMinimized()) janela.restore();
      janela.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', (request) => net.fetch(pathToFileURL(resolverArquivo(request.url)).toString()));
    criarJanela();
  });

  app.on('window-all-closed', () => app.quit());
}
