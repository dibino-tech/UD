import { app, BrowserWindow, utilityProcess } from 'electron';
import type { UtilityProcess } from 'electron';
import { createServer } from 'node:net';
import path from 'node:path';

const here = __dirname;
const devUrl = process.env.DESKTOP_RENDERER_URL;
let windowRef: BrowserWindow | null = null;
let webServer: UtilityProcess | null = null;
let serverUrl: URL | null = null;
let serverExitCode: number | null = null;

async function reserveLoopbackPort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') { server.close(); reject(new Error('Could not reserve a local port')); return; }
      const { port } = address;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForWebServer(url: URL, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!devUrl && serverExitCode !== null) throw new Error(`Next.js server exited with code ${serverExitCode}`);
    try { const response = await fetch(url); if (response.ok) return; } catch { /* Wait for Next.js to bind. */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Next.js server did not become ready in time');
}

async function startPackagedWebServer(): Promise<URL> {
  const port = await reserveLoopbackPort();
  const root = path.join(process.resourcesPath, 'web');
  const serverPath = path.join(root, 'apps', 'web', 'server.js');
  const url = new URL(`http://127.0.0.1:${port}`);
  serverExitCode = null;
  webServer = utilityProcess.fork(serverPath, [], {
    cwd: path.dirname(serverPath),
    env: { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port), API_INTERNAL_URL: process.env.API_INTERNAL_URL ?? '' },
    stdio: 'pipe',
    serviceName: 'Next.js local server',
  });
  webServer.on('exit', (code) => { serverExitCode = code ?? 1; if (code !== 0) console.error(`Next.js server exited with code ${code ?? 'unknown'}`); });
  webServer.stderr?.on('data', (chunk: Buffer) => console.error(chunk.toString()));
  await waitForWebServer(url);
  return url;
}

function createWindow(url: URL): void {
  windowRef = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    webPreferences: {
      preload: path.join(here, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const allowedOrigin = url.origin;
  windowRef.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  windowRef.webContents.on('will-navigate', (event, target) => {
    try { if (new URL(target).origin !== allowedOrigin) event.preventDefault(); }
    catch { event.preventDefault(); }
  });
  void windowRef.loadURL(url.toString());
  windowRef.on('closed', () => { windowRef = null; });
}

void app.whenReady().then(async () => {
  try {
    serverUrl = devUrl ? new URL(devUrl) : await startPackagedWebServer();
    createWindow(serverUrl);
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0 && serverUrl) createWindow(serverUrl); });
  } catch (error) {
    console.error('Desktop startup failed:', error);
    app.quit();
  }
});

app.on('before-quit', () => { webServer?.kill(); webServer = null; });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
