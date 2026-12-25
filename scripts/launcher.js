'use strict';

/**
 * SAHAAS Road Safety Edition v3.0.0 — Bulletproof All-in-One Launcher
 *
 * Supports both LAN mode (default) and Tunnel mode (`--tunnel` / START_EXPO_TUNNEL.bat).
 *
 * Orchestrates:
 * 1. Accurate active LAN IPv4 detection (excludes VirtualBox / Hyper-V / WSL / VPN / Loopback).
 * 2. Automatic .env synchronization (EXPO_PUBLIC_SOTEAI_URL) preserving Cloudinary config.
 * 3. Clean release of stale listeners on ports 8000 & 8081 + stale .expo cache cleanup.
 * 4. SoteAI FastAPI ML Backend startup (port 8000) + health verification.
 * 5. Expo SDK 58 Metro startup (port 8081) in LAN or Tunnel mode.
 * 6. Pre-warming & HTTP 200 verification of the EXACT Android `launchAsset.url` from Expo's
 *    manifest BEFORE showing QR (catches any JS/Metro bundling error immediately).
 * 7. Crisp pure-UTF8 high-contrast black-on-white QR code rendered directly in CMD
 *    (plus 520x520 qr_expo.png backup).
 * 8. Full live Metro logging (never hides runtime errors) + clean Ctrl+C shutdown.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const QRCode = require('qrcode');

const PROJECT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(PROJECT_DIR, '.env');
const ENV_EXAMPLE_PATH = path.join(PROJECT_DIR, '.env.example');
const EXPO_CACHE_DIR = path.join(PROJECT_DIR, '.expo');
const BACKEND_SCRIPT = path.join(PROJECT_DIR, 'backend', 'soteai_server.py');
const QR_PNG_PATH = path.join(PROJECT_DIR, 'qr_expo.png');

const METRO_PORT = 8081;
const SOTEAI_PORT = 8000;
const USE_TUNNEL = process.argv.includes('--tunnel');

let backendProc = null;
let expoProc = null;
let shuttingDown = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stripAnsi = (str) => String(str || '').replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');

function logStep(step, msg) {
  console.log(`  [${step}] ${msg}`);
}

function logOk(msg) {
  console.log(`  [OK]   ${msg}`);
}

function logWarn(msg) {
  console.log(`  [WARN] ${msg}`);
}

function logErr(msg) {
  console.error(`  [ERR]  ${msg}`);
}

/**
 * Finds the best active LAN IPv4 address for Expo Go on a physical phone.
 * Prioritizes default-gateway Wi-Fi / Hotspot / USB-tethering interfaces and
 * strictly excludes VirtualBox, Hyper-V, WSL, VMware, Loopback, APIPA, and VPNs.
 */
function detectActiveLanIP() {
  const excludedName =
    /virtualbox|vmware|vethernet|hyper-v|wsl|loopback|tailscale|zerotier|hamachi|bluetooth|npcap|docker|wireguard|warp|cloudflare|proton|nord|openvpn|wintun|tap-windows|cisco|radmin|mullvad|surfshark|expressvpn|fortinet|globalprotect|\bvpn\b/i;

  const isBadIp = (ip) =>
    !ip ||
    ip === '127.0.0.1' ||
    ip.startsWith('169.254.') ||
    ip.startsWith('192.168.56.') ||
    ip.startsWith('172.17.');

  if (process.platform === 'win32') {
    try {
      const psScript = [
        "$cfgs = Get-NetIPConfiguration | Where-Object {",
        "  $_.IPv4DefaultGateway -ne $null -and",
        "  $_.NetAdapter.Status -eq 'Up' -and",
        "  $_.InterfaceAlias -notmatch 'VirtualBox|VMware|vEthernet|Hyper-V|WSL|Loopback|Tailscale|ZeroTier|Bluetooth|WireGuard|WARP|Cloudflare|Proton|Nord|OpenVPN|Wintun|Cisco|Radmin|Hamachi|Mullvad|Surfshark|Fortinet|GlobalProtect|VPN'",
        "}",
        "$sorted = $cfgs | Sort-Object {",
        "  if ($_.InterfaceAlias -match 'Wi-Fi|Wireless|WLAN') { 0 }",
        "  elseif ($_.InterfaceAlias -match 'USB|RNDIS|Remote NDIS|Ethernet') { 1 }",
        "  else { 2 }",
        "}",
        "$sorted | ForEach-Object { $_.InterfaceAlias + '=' + $_.IPv4Address.IPAddress }",
      ].join(' ');

      const raw = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
        { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();

      if (raw) {
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const valid = [];
        for (const line of lines) {
          const idx = line.lastIndexOf('=');
          if (idx <= 0) continue;
          const alias = line.slice(0, idx).trim();
          const ip = line.slice(idx + 1).trim();
          if (!isBadIp(ip) && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
            valid.push({ alias, ip });
          }
        }
        if (valid.length > 0) {
          return { primary: valid[0], all: valid };
        }
      }
    } catch {
      // Fall through cleanly to Node os.networkInterfaces()
    }
  }

  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (excludedName.test(name)) continue;
    for (const addr of addrs || []) {
      if (addr.family === 'IPv4' && !addr.internal && !isBadIp(addr.address)) {
        const score = /wi-fi|wireless|wlan/i.test(name)
          ? 0
          : /usb|rndis|ethernet/i.test(name)
            ? 1
            : 2;
        candidates.push({ alias: name, ip: addr.address, score });
      }
    }
  }
  candidates.sort((a, b) => a.score - b.score);

  if (candidates.length > 0) {
    return { primary: candidates[0], all: candidates };
  }
  return { primary: null, all: [] };
}

function freePortWindows(port) {
  if (process.platform !== 'win32') return;
  try {
    const cmd = `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }`;
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], {
      timeout: 5000,
      stdio: 'ignore',
    });
  } catch {
    // Ignore if no listener exists
  }
}

function clearStaleExpoCache() {
  try {
    if (fs.existsSync(EXPO_CACHE_DIR)) {
      fs.rmSync(EXPO_CACHE_DIR, { recursive: true, force: true });
    }
  } catch {
    // Non-fatal
  }
}

function syncEnvFile(soteaiUrl) {
  if (!fs.existsSync(ENV_PATH) && fs.existsSync(ENV_EXAMPLE_PATH)) {
    fs.copyFileSync(ENV_EXAMPLE_PATH, ENV_PATH);
  }
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  if (/^EXPO_PUBLIC_SOTEAI_URL=.*$/m.test(content)) {
    content = content.replace(/^EXPO_PUBLIC_SOTEAI_URL=.*$/m, `EXPO_PUBLIC_SOTEAI_URL=${soteaiUrl}`);
  } else {
    content = `${content.trimEnd()}\nEXPO_PUBLIC_SOTEAI_URL=${soteaiUrl}\n`;
  }
  fs.writeFileSync(ENV_PATH, content, 'utf8');
}

function httpGet(url, timeoutMs = 4000, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size <= 512 * 1024) {
          chunks.push(chunk);
        }
      });
      res.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        resolve({
          statusCode: res.statusCode,
          contentType: String(res.headers['content-type'] || ''),
          size,
          body,
        });
      });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms`));
    });
    req.on('error', reject);
  });
}

async function waitForSoteAI(maxSeconds = 25) {
  for (let i = 0; i < maxSeconds; i++) {
    try {
      const res = await httpGet(`http://127.0.0.1:${SOTEAI_PORT}/api/v1/health`, 2000);
      if (res.statusCode === 200 && res.body.includes('healthy')) {
        return true;
      }
    } catch {
      // still booting
    }
    await sleep(1000);
  }
  return false;
}

async function waitForMetro(maxSeconds = 60) {
  for (let i = 0; i < maxSeconds; i++) {
    try {
      const res = await httpGet(`http://127.0.0.1:${METRO_PORT}/status`, 2000);
      if (res.statusCode === 200 && res.body.includes('packager-status:running')) {
        return true;
      }
    } catch {
      // still booting
    }
    await sleep(1000);
  }
  return false;
}

function hasPython() {
  try {
    const out = execFileSync('python', ['--version'], {
      encoding: 'utf8',
      timeout: 4000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return out || 'Python';
  } catch {
    return null;
  }
}

function ensureNgrokInstalled() {
  const localPkg = path.join(PROJECT_DIR, 'node_modules', '@expo', 'ngrok', 'package.json');
  if (fs.existsSync(localPkg)) return true;
  logStep('SETUP', 'Installing @expo/ngrok once for Tunnel mode...');
  try {
    execFileSync(
      process.platform === 'win32' ? 'cmd.exe' : 'npm',
      process.platform === 'win32'
        ? ['/d', '/s', '/c', 'npm.cmd install --no-save @expo/ngrok']
        : ['install', '--no-save', '@expo/ngrok'],
      { cwd: PROJECT_DIR, stdio: 'inherit', timeout: 120000 }
    );
    return true;
  } catch {
    return false;
  }
}

async function renderBannerAndQR({
  modeLabel,
  lanIp,
  ifaceAlias,
  allIfaces,
  expoUrl,
  soteUrl,
  soteHealthy,
  bundleKb,
}) {
  try {
    await QRCode.toFile(QR_PNG_PATH, expoUrl, {
      width: 520,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    });
  } catch {
    // Non-fatal
  }

  const qrUtf8 = await QRCode.toString(expoUrl, {
    type: 'utf8',
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#ffffff', light: '#000000' },
  });

  const indentedQr = qrUtf8
    .split('\n')
    .map((line) => '        ' + line)
    .join('\n');

  try {
    console.clear();
  } catch {
    // ignore
  }

  console.log('');
  console.log('  ================================================================================');
  console.log(`     SAHAAS ROAD SAFETY EDITION v3.0.0   |   ALL SERVICES READY (${modeLabel})`);
  console.log('  ================================================================================');
  if (lanIp) {
    console.log(`     Network Adapter  :  ${ifaceAlias} (${lanIp})`);
  }
  if (allIfaces.length > 1) {
    const others = allIfaces
      .slice(1)
      .map((x) => `${x.alias}: ${x.ip}`)
      .join(', ');
    console.log(`     Other Adapters   :  ${others}`);
  }
  console.log(`     Expo Go URL      :  ${expoUrl}`);
  if (soteUrl) {
    console.log(`     SoteAI ML Server :  ${soteUrl}  [${soteHealthy ? 'HEALTHY' : 'LOCAL FALLBACK'}]`);
  }
  console.log(`     Android Bundle   :  PRE-WARMED & VERIFIED (${bundleKb} KB)`);
  console.log('     Police Demo Auth :  Username: admin   |   Password: 1234');
  console.log(`     Backup QR PNG    :  ${QR_PNG_PATH}`);
  console.log('  ================================================================================');
  console.log('');
  console.log('     SCAN THIS QR CODE WITH EXPO GO ON YOUR ANDROID PHONE:');
  console.log('');
  console.log(indentedQr);
  console.log('');
  console.log('  --------------------------------------------------------------------------------');
  if (USE_TUNNEL) {
    console.log('     * Tunnel mode active: works on ANY Wi-Fi or 5G mobile network.');
  } else {
    console.log('     * Phone & PC must be on the SAME Wi-Fi or Mobile Hotspot.');
    console.log('     * On restricted/college Wi-Fi or 5G? Run START_EXPO_TUNNEL.bat instead.');
  }
  console.log('     * Keep this CMD window open while using the app (live logs appear below).');
  console.log('     * Press Ctrl+C to stop both Expo Metro and SoteAI ML Backend cleanly.');
  console.log('  --------------------------------------------------------------------------------');
  console.log('');
}

function cleanupAndExit(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\n  [INFO] Stopping SAHAAS services (Expo Metro + SoteAI ML Backend)...');
  try {
    if (expoProc && !expoProc.killed) expoProc.kill();
  } catch {}
  try {
    if (backendProc && !backendProc.killed) backendProc.kill();
  } catch {}
  freePortWindows(METRO_PORT);
  freePortWindows(SOTEAI_PORT);
  process.exit(code);
}

process.on('SIGINT', () => cleanupAndExit(0));
process.on('SIGTERM', () => cleanupAndExit(0));

async function main() {
  console.log('');
  console.log('  ================================================================================');
  console.log(
    `     SAHAAS ROAD SAFETY EDITION v3.0.0   |   STARTING (${USE_TUNNEL ? 'TUNNEL MODE' : 'LAN MODE'})`
  );
  console.log('  ================================================================================');
  console.log('');

  if (USE_TUNNEL) {
    const okNgrok = ensureNgrokInstalled();
    if (!okNgrok) {
      logErr('Could not install @expo/ngrok for Tunnel mode. Check internet connection.');
      process.exit(1);
    }
  }

  // 1. Detect Active LAN IPv4
  logStep('1/5', 'Detecting active LAN IPv4 address (Wi-Fi / Hotspot / USB)...');
  const netInfo = detectActiveLanIP();
  if (!netInfo.primary && !USE_TUNNEL) {
    logErr('No active Wi-Fi, Hotspot, or Ethernet IPv4 network found!');
    logErr('Connect to Wi-Fi/Hotspot or run START_EXPO_TUNNEL.bat.');
    process.exit(1);
  }
  const lanIp = netInfo.primary ? netInfo.primary.ip : '127.0.0.1';
  const ifaceAlias = netInfo.primary ? netInfo.primary.alias : 'Local';
  const soteUrl = `http://${lanIp}:${SOTEAI_PORT}`;
  if (netInfo.primary) {
    logOk(`Active Network: ${ifaceAlias} -> ${lanIp}`);
  }

  // 2. Sync .env, clear stale .expo cache, and free ports
  logStep('2/5', 'Clearing stale .expo cache, syncing .env, and freeing ports (8000 & 8081)...');
  clearStaleExpoCache();
  syncEnvFile(soteUrl);
  logOk(`.env updated: EXPO_PUBLIC_SOTEAI_URL=${soteUrl}`);
  freePortWindows(SOTEAI_PORT);
  freePortWindows(METRO_PORT);
  await sleep(400);

  // 3. Start SoteAI ML Backend
  let soteHealthy = false;
  const pyVer = hasPython();
  if (pyVer && fs.existsSync(BACKEND_SCRIPT)) {
    logStep('3/5', `Starting SoteAI FastAPI ML Backend (${pyVer}) on port ${SOTEAI_PORT}...`);
    backendProc = spawn(
      'python',
      ['-m', 'uvicorn', 'backend.soteai_server:app', '--host', '0.0.0.0', '--port', String(SOTEAI_PORT)],
      {
        cwd: PROJECT_DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      }
    );

    const backendErrs = [];
    backendProc.stderr.on('data', (d) => {
      const txt = d.toString('utf8').trim();
      if (txt) backendErrs.push(txt);
    });

    soteHealthy = await waitForSoteAI(25);
    if (soteHealthy) {
      logOk(`SoteAI ML Backend is HEALTHY at ${soteUrl}`);
    } else {
      logWarn('SoteAI ML Backend did not report healthy in time (app will use local fallback).');
      if (backendErrs.length > 0) {
        logWarn(`Backend output: ${backendErrs.slice(-2).join(' | ').slice(0, 220)}`);
      }
    }
  } else {
    logWarn('Python or backend/soteai_server.py not found — app will use local rule-based fallback.');
  }

  // 4. Start Expo SDK 58 Metro Server (LAN or Tunnel)
  const expoModeFlag = USE_TUNNEL ? '--tunnel' : '--lan';
  let resolvedExpoUrl = USE_TUNNEL ? null : `exp://${lanIp}:${METRO_PORT}`;

  logStep('4/5', `Starting Expo SDK 58 Metro Bundler (${expoModeFlag} --clear --port ${METRO_PORT})...`);
  const expoEnv = {
    ...process.env,
    EXPO_NO_TELEMETRY: '1',
    ...(USE_TUNNEL ? {} : { REACT_NATIVE_PACKAGER_HOSTNAME: lanIp }),
  };

  const expoCmd = `npx.cmd expo start ${expoModeFlag} --clear --port ${METRO_PORT}`;
  expoProc =
    process.platform === 'win32'
      ? spawn('cmd.exe', ['/d', '/s', '/c', expoCmd], {
          cwd: PROJECT_DIR,
          env: expoEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      : spawn('npx', ['expo', 'start', expoModeFlag, '--clear', '--port', String(METRO_PORT)], {
          cwd: PROJECT_DIR,
          env: expoEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
        });

  let ready = false;
  const bootLogs = [];

  const handleOutput = (chunk, isErr) => {
    const clean = stripAnsi(chunk.toString('utf8'));
    if (USE_TUNNEL && !resolvedExpoUrl) {
      const match = clean.match(/exp:\/\/[^\s"'<>]+/i);
      if (match && match[0] && !match[0].includes('127.0.0.1')) {
        resolvedExpoUrl = match[0].trim();
      }
    }

    if (!ready) {
      bootLogs.push(clean);
      return;
    }

    const lines = clean
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^[█▀▄░▒▓\s]+$/.test(l) && !/^Metro waiting on/i.test(l));
    for (const l of lines) {
      if (isErr) {
        console.error(`  [METRO] ${l}`);
      } else {
        console.log(`  [METRO] ${l}`);
      }
    }
  };

  expoProc.stdout.on('data', (chunk) => handleOutput(chunk, false));
  expoProc.stderr.on('data', (chunk) => handleOutput(chunk, true));

  expoProc.on('exit', (code) => {
    if (!shuttingDown) {
      logErr(`Expo Metro exited unexpectedly (code ${code}).`);
      if (bootLogs.length > 0) {
        console.error(bootLogs.slice(-15).join('\n'));
      }
      cleanupAndExit(code || 1);
    }
  });

  const metroLive = await waitForMetro(60);
  if (!metroLive) {
    logErr('Expo Metro did not start within 60 seconds.');
    if (bootLogs.length > 0) {
      console.error(bootLogs.slice(-15).join('\n'));
    }
    cleanupAndExit(1);
  }

  if (USE_TUNNEL) {
    logStep('4/5', 'Waiting for Expo ngrok tunnel URL...');
    for (let i = 0; i < 45 && !resolvedExpoUrl; i++) {
      await sleep(1000);
    }
    if (!resolvedExpoUrl) {
      logErr('Tunnel URL did not appear within 45 seconds.');
      console.error(bootLogs.slice(-15).join('\n'));
      cleanupAndExit(1);
    }
  }
  logOk(`Expo Metro is listening at ${resolvedExpoUrl}`);

  // 5. Verify Expo Android manifest AND pre-warm the EXACT launchAsset.url
  logStep('5/5', 'Verifying Expo Android manifest & pre-warming Hermes bundle (~5-12s once)...');
  let bundleKb = '?';
  try {
    const manifestHost = USE_TUNNEL ? '127.0.0.1' : lanIp;
    const manifestRes = await httpGet(`http://${manifestHost}:${METRO_PORT}/`, 12000, {
      'expo-platform': 'android',
      Accept: 'application/expo+json,application/json',
    });
    if (manifestRes.statusCode !== 200) {
      throw new Error(`Expo manifest returned HTTP ${manifestRes.statusCode}: ${manifestRes.body.slice(0, 200)}`);
    }

    let bundleUrl = `http://${manifestHost}:${METRO_PORT}/index.bundle?platform=android&dev=true&hot=false&lazy=false&transform.engine=hermes&transform.bytecode=1`;
    let advertisedUrl = null;
    try {
      const manifestJson = JSON.parse(manifestRes.body);
      advertisedUrl = manifestJson?.launchAsset?.url || null;
    } catch {
      const m = manifestRes.body.match(/"launchAsset"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+)"/);
      if (m && m[1]) advertisedUrl = m[1].replace(/\\\//g, '/');
    }
    if (advertisedUrl && typeof advertisedUrl === 'string' && /^https?:\/\//i.test(advertisedUrl)) {
      bundleUrl = advertisedUrl.replace(/^https?:\/\/[^/]+/i, `http://${manifestHost}:${METRO_PORT}`);
    }

    const res = await httpGet(bundleUrl, 120000);
    if (res.statusCode !== 200) {
      logErr(`Android bundle failed with HTTP ${res.statusCode}: ${res.body.slice(0, 400)}`);
      cleanupAndExit(1);
    }
    if (res.contentType.includes('application/json') && res.body.includes('"errors"')) {
      logErr(`Metro reported a bundle error: ${res.body.slice(0, 400)}`);
      cleanupAndExit(1);
    }
    bundleKb = (res.size / 1024).toFixed(1);
    logOk(`Android Hermes bundle verified HTTP 200 (${bundleKb} KB)`);
  } catch (err) {
    logErr(`Could not pre-warm Android bundle: ${err.message}`);
    logErr('Try running START_EXPO_TUNNEL.bat or right-clicking START_EXPO.bat -> Run as Administrator once.');
    cleanupAndExit(1);
  }

  ready = true;
  await renderBannerAndQR({
    modeLabel: USE_TUNNEL ? 'TUNNEL' : 'LAN',
    lanIp: netInfo.primary ? lanIp : null,
    ifaceAlias,
    allIfaces: netInfo.all,
    expoUrl: resolvedExpoUrl,
    soteUrl,
    soteHealthy,
    bundleKb,
  });

  await new Promise(() => {});
}

main().catch((err) => {
  logErr(err?.stack || err?.message || String(err));
  cleanupAndExit(1);
});
