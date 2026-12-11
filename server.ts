import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROKU_ECP_PORT = 8060;
const COMMAND_TIMEOUT_MS = 2500;
const STATUS_TIMEOUT_MS = 2200;
const SCAN_TIMEOUT_MS = 450;

const DATA_DIR = path.resolve(__dirname, 'data');
const LOCAL_CONFIG_FILE = path.resolve(DATA_DIR, 'config.json');
const HOME_CONFIG_DIR = path.resolve(os.homedir(), '.config', 'rokudeck');
const HOME_CONFIG_FILE = path.resolve(HOME_CONFIG_DIR, 'config.json');
const PID_FILE = path.resolve(HOME_CONFIG_DIR, 'rokudeck.pid');
const LOG_FILE = path.resolve(DATA_DIR, 'rokudeck.log');

const DEFAULT_PLACEHOLDER_IPS = new Set([
  '192.168.1.101',
  '192.168.1.102',
  '192.168.1.103',
  '192.168.1.104',
]);

const ALLOWED_ECP_KEYS = new Set([
  'Home',
  'Rev',
  'Fwd',
  'Play',
  'Select',
  'Left',
  'Right',
  'Down',
  'Up',
  'Back',
  'InstantReplay',
  'Info',
  'Backspace',
  'Search',
  'Enter',
  'FindRemote',
  'VolumeDown',
  'VolumeMute',
  'VolumeUp',
  'PowerOff',
  'PowerOn',
  'Power',
  'ChannelUp',
  'ChannelDown',
  'InputTuner',
  'InputHDMI1',
  'InputHDMI2',
  'InputHDMI3',
  'InputHDMI4',
  'InputAV1',
]);

interface ParsedDeviceInfo {
  udn?: string;
  serialNumber?: string;
  deviceId?: string;
  modelName?: string;
  modelNumber?: string;
  userDeviceName?: string;
  friendlyDeviceName?: string;
  softwareVersion?: string;
  powerMode?: string;
  networkType?: string;
  supportsFindRemote?: boolean;
  isTv?: boolean;
}

interface ParsedApp {
  id: string;
  name: string;
  type: string;
  version: string;
}

interface ParsedMediaPlayer {
  state: string;
  positionMs: number;
  durationMs: number;
}

interface StoredDeviceSlot {
  id: string;
  slot: 1 | 2 | 3 | 4;
  name: string;
  room: string;
  ip: string;
  model: string;
  softwareVersion?: string;
}

interface StoredDiscoveredDevice {
  ip: string;
  name: string;
  modelName: string;
  modelNumber: string;
  serialNumber: string;
  powerMode: string;
  softwareVersion: string;
  supportsFindRemote: boolean;
}

interface StoredMacroStep {
  type: 'key' | 'launch';
  value: string;
  label: string;
  delayMs: number;
}

interface StoredMacro {
  id: string;
  name: string;
  description: string;
  targetAll: boolean;
  steps: StoredMacroStep[];
}

type KeepAliveKey = 'Backspace' | 'PowerOn' | 'InstantReplay' | 'Info';

interface KeepAliveConfig {
  enabled: boolean;
  intervalMinutes: 1 | 5 | 10 | 15;
  key: KeepAliveKey;
  lastPulseAt?: number;
  lastPulseSummary?: string;
}

interface ServerPersistedConfig {
  devices?: StoredDeviceSlot[];
  discovered?: StoredDiscoveredDevice[];
  macros?: StoredMacro[];
  activeDeviceId?: string;
  keepAlive?: KeepAliveConfig;
  updatedAt?: number;
}

const DEFAULT_KEEP_ALIVE: KeepAliveConfig = {
  enabled: false,
  intervalMinutes: 5,
  key: 'Backspace',
};

const ALLOWED_KEEP_ALIVE_KEYS = new Set<KeepAliveKey>([
  'Backspace',
  'PowerOn',
  'InstantReplay',
  'Info',
]);

const ALLOWED_KEEP_ALIVE_INTERVALS = new Set<1 | 5 | 10 | 15>([1, 5, 10, 15]);

const INITIAL_SERVER_DEVICES: StoredDeviceSlot[] = [
  {
    id: 'roku-1',
    slot: 1,
    name: 'Living Room Ultra',
    room: 'Living Room',
    ip: '192.168.1.101',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
  },
  {
    id: 'roku-2',
    slot: 2,
    name: 'Theater Ultra',
    room: 'Home Theater',
    ip: '192.168.1.102',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
  },
  {
    id: 'roku-3',
    slot: 3,
    name: 'Primary Bedroom',
    room: 'Bedroom',
    ip: '192.168.1.103',
    model: 'Roku Ultra 4800X',
    softwareVersion: '14.0',
  },
  {
    id: 'roku-4',
    slot: 4,
    name: 'Office Monitor',
    room: 'Office',
    ip: '192.168.1.104',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
  },
];

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .trim();
}

function extractXmlTag(xml: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const match = re.exec(xml);
  return match ? decodeXmlEntities(match[1]) : undefined;
}

/**
 * Strictly validates that the provided host is a private RFC1918 LAN IPv4 address.
 * Blocks loopback (127.0.0.0/8), link-local/cloud metadata (169.254.0.0/16),
 * public routable IPs, hostnames, and broadcast/network endpoints.
 */
function validatePrivateLanIp(rawHost: unknown): string | null {
  if (typeof rawHost !== 'string') return null;
  const host = rawHost.trim();
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return null;

  const octets = match.slice(1).map((n) => Number(n));
  if (octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;

  const [a, b, c, d] = octets;

  if (d === 0 || d === 255) return null;

  const is10 = a === 10;
  const is172 = a === 172 && b >= 16 && b <= 31;
  const is192 = a === 192 && b === 168;

  if (!is10 && !is172 && !is192) return null;

  return `${a}.${b}.${c}.${d}`;
}

function validateSubnetPrefix(rawPrefix: unknown): string | null {
  if (typeof rawPrefix !== 'string') return null;
  const prefix = rawPrefix.trim().replace(/\.$/, '');
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(prefix);
  if (!match) return null;

  const [a, b, c] = match.slice(1).map((n) => Number(n));
  if ([a, b, c].some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;

  const is10 = a === 10;
  const is172 = a === 172 && b >= 16 && b <= 31;
  const is192 = a === 192 && b === 168;
  if (!is10 && !is172 && !is192) return null;

  return `${a}.${b}.${c}`;
}

function validateAppId(rawAppId: unknown): string | null {
  if (typeof rawAppId !== 'string' && typeof rawAppId !== 'number') return null;
  const appId = String(rawAppId).trim();
  if (!/^[a-zA-Z0-9._-]{1,32}$/.test(appId)) return null;
  return appId;
}

function validateEcpKey(rawKey: unknown): string | null {
  if (typeof rawKey !== 'string') return null;
  const key = rawKey.trim();
  if (ALLOWED_ECP_KEYS.has(key)) return key;
  if (/^Lit_[A-Za-z0-9%._~-]{1,12}$/.test(key)) return key;
  return null;
}

function safeShortString(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(provided).digest();
  const hashB = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getConfiguredPasscode(): string {
  return (process.env.ROKUDECK_PASSCODE || '').trim();
}

function requirePasscodeIfConfigured(req: Request, res: Response, next: NextFunction): void {
  const expected = getConfiguredPasscode();
  if (!expected) {
    next();
    return;
  }

  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const isIconGet = req.method === 'GET' && req.path === '/api/roku/icon';
  const queryToken = isIconGet && typeof req.query.token === 'string' ? req.query.token.trim() : '';
  const provided = bearerToken || queryToken;

  if (!provided || !timingSafeMatch(provided, expected)) {
    res.status(401).json({ error: 'Relay passcode required.', passcodeRequired: true });
    return;
  }

  next();
}

/**
 * Reads persistent config from ~/.config/rokudeck/config.json first (survives git clean/re-clone)
 * and falls back to ./data/config.json.
 */
function readServerConfig(): ServerPersistedConfig {
  const candidates = [HOME_CONFIG_FILE, LOCAL_CONFIG_FILE];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed as ServerPersistedConfig;
      }
    } catch {
      // Try next candidate
    }
  }
  return {};
}

/**
 * Writes persistent config to both ~/.config/rokudeck/config.json and ./data/config.json.
 */
function writeServerConfig(config: ServerPersistedConfig): void {
  const payload = JSON.stringify(config, null, 2);

  try {
    if (HOME_CONFIG_FILE.startsWith(HOME_CONFIG_DIR + path.sep)) {
      fs.mkdirSync(HOME_CONFIG_DIR, { recursive: true });
      fs.writeFileSync(HOME_CONFIG_FILE, payload, 'utf8');
    }
  } catch {
    // Ignore if home dir is read-only
  }

  if (LOCAL_CONFIG_FILE.startsWith(DATA_DIR + path.sep)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(LOCAL_CONFIG_FILE, payload, 'utf8');
  }
}

/**
 * Automatically populates any unconfigured default slots (192.168.1.101-104) with newly discovered
 * Roku Ultras and saves the discovered list + slots to disk immediately.
 */
function mergeDiscoveredIntoServerConfig(foundDevices: StoredDiscoveredDevice[]): ServerPersistedConfig {
  const current = readServerConfig();
  const slots: StoredDeviceSlot[] =
    Array.isArray(current.devices) && current.devices.length === 4
      ? current.devices.map((d) => ({ ...d }))
      : INITIAL_SERVER_DEVICES.map((d) => ({ ...d }));

  if (foundDevices.length > 0) {
    const assignedIps = new Set(slots.map((s) => s.ip));

    for (const found of foundDevices) {
      // If this IP is already assigned to a slot, refresh its name/model/OS version
      const existingSlot = slots.find((s) => s.ip === found.ip);
      if (existingSlot) {
        if (found.name) existingSlot.name = found.name;
        if (found.modelName) existingSlot.model = found.modelName;
        if (found.softwareVersion) existingSlot.softwareVersion = found.softwareVersion;
        continue;
      }

      // Otherwise assign it to the first slot that still has an unconfigured placeholder IP
      const availablePlaceholder = slots.find(
        (s) => DEFAULT_PLACEHOLDER_IPS.has(s.ip) && !foundDevices.some((f) => f.ip === s.ip)
      );
      if (availablePlaceholder && !assignedIps.has(found.ip)) {
        availablePlaceholder.ip = found.ip;
        availablePlaceholder.name = found.name || availablePlaceholder.name;
        availablePlaceholder.room = (found.name || availablePlaceholder.room).slice(0, 20);
        availablePlaceholder.model = found.modelName || availablePlaceholder.model;
        availablePlaceholder.softwareVersion = found.softwareVersion || availablePlaceholder.softwareVersion;
        assignedIps.add(found.ip);
      }
    }
  }

  const nextConfig: ServerPersistedConfig = {
    ...current,
    devices: slots,
    discovered: foundDevices.length > 0 ? foundDevices : current.discovered || [],
    updatedAt: Date.now(),
  };

  try {
    writeServerConfig(nextConfig);
  } catch {
    // Ignore write failure
  }

  return nextConfig;
}

function buildRokuUrl(ip: string, endpointPath: string): string {
  return `http://${ip}:${ROKU_ECP_PORT}${endpointPath}`;
}

async function fetchRoku(
  ip: string,
  endpointPath: string,
  method: 'GET' | 'POST',
  timeoutMs: number
): Promise<{ ok: boolean; status: number; text: string; elapsedMs: number; error?: string }> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(buildRokuUrl(ip, endpointPath), {
      method,
      headers: method === 'POST' ? { 'Content-Length': '0' } : undefined,
      redirect: 'error',
      signal: controller.signal,
    });
    const text = await response.text();
    const cleanText = text.replace(/\s+/g, ' ').trim();
    let error: string | undefined;
    if (!response.ok) {
      if (response.status === 403) {
        error = `HTTP 403: Blocked by Roku (${cleanText || 'Set Control by mobile apps → Permissive / Enabled'})`;
      } else {
        error = `HTTP ${response.status}${cleanText ? `: ${cleanText.slice(0, 80)}` : ''}`;
      }
    }
    return {
      ok: response.ok,
      status: response.status,
      text,
      elapsedMs: Date.now() - started,
      error,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Connection timed out'
          : err.message
        : 'Network unreachable';
    return {
      ok: false,
      status: 0,
      text: '',
      elapsedMs: Date.now() - started,
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

function parseDeviceInfoXml(xml: string): ParsedDeviceInfo {
  return {
    udn: extractXmlTag(xml, 'udn'),
    serialNumber: extractXmlTag(xml, 'serial-number'),
    deviceId: extractXmlTag(xml, 'device-id'),
    modelName: extractXmlTag(xml, 'model-name'),
    modelNumber: extractXmlTag(xml, 'model-number'),
    userDeviceName: extractXmlTag(xml, 'user-device-name'),
    friendlyDeviceName: extractXmlTag(xml, 'friendly-device-name'),
    softwareVersion: extractXmlTag(xml, 'software-version'),
    powerMode: extractXmlTag(xml, 'power-mode'),
    networkType: extractXmlTag(xml, 'network-type'),
    supportsFindRemote: extractXmlTag(xml, 'supports-find-remote') === 'true',
    isTv: extractXmlTag(xml, 'is-tv') === 'true',
  };
}

function parseAppsXml(xml: string): ParsedApp[] {
  const apps: ParsedApp[] = [];
  const regex = /<app\s+([^>]+)>([\s\S]*?)<\/app>/gi;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(xml)) !== null) {
    const attrs = match[1];
    const name = decodeXmlEntities(match[2]);
    const idMatch = /id="([^"]+)"/i.exec(attrs);
    const typeMatch = /type="([^"]+)"/i.exec(attrs);
    const versionMatch = /version="([^"]+)"/i.exec(attrs);
    if (idMatch && name) {
      apps.push({
        id: idMatch[1],
        name,
        type: typeMatch ? typeMatch[1] : 'appl',
        version: versionMatch ? versionMatch[1] : '',
      });
    }
  }
  return apps;
}

function parseActiveAppXml(xml: string): { id?: string; name: string } {
  const appWithId = /<app[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/app>/i.exec(xml);
  if (appWithId) {
    return { id: appWithId[1], name: decodeXmlEntities(appWithId[2]) };
  }
  const plainApp = extractXmlTag(xml, 'app');
  return { name: plainApp || 'Home Screen' };
}

function parseMediaPlayerXml(xml: string): ParsedMediaPlayer {
  const stateMatch = /<player[^>]*state="([^"]+)"/i.exec(xml);
  const posRaw = extractXmlTag(xml, 'position') || '0';
  const durRaw = extractXmlTag(xml, 'duration') || '0';
  return {
    state: stateMatch ? stateMatch[1] : 'none',
    positionMs: parseInt(posRaw, 10) || 0,
    durationMs: parseInt(durRaw, 10) || 0,
  };
}

function getLocalLanInterfaces(): Array<{ name: string; address: string; subnetPrefix: string }> {
  const result: Array<{ name: string; address: string; subnetPrefix: string }> = [];
  const interfaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const info of addrs) {
      if (info.family === 'IPv4' && !info.internal) {
        const valid = validatePrivateLanIp(info.address);
        if (valid) {
          const parts = valid.split('.');
          result.push({
            name,
            address: valid,
            subnetPrefix: `${parts[0]}.${parts[1]}.${parts[2]}`,
          });
        }
      }
    }
  }
  return result;
}

function discoverRokusOnInterface(bindAddress: string | null, durationMs: number): Promise<string[]> {
  return new Promise((resolve) => {
    const discovered = new Set<string>();
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    const ssdpPayload = Buffer.from(
      [
        'M-SEARCH * HTTP/1.1',
        'HOST: 239.255.255.250:1900',
        'MAN: "ssdp:discover"',
        'MX: 2',
        'ST: roku:ecp',
        '',
        '',
      ].join('\r\n')
    );

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try {
        socket.close();
      } catch {
        // Ignore close errors
      }
      resolve(Array.from(discovered));
    };

    const timer = setTimeout(finish, durationMs);

    socket.on('error', () => {
      clearTimeout(timer);
      finish();
    });

    socket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8');
      if (/roku:ecp/i.test(text) || /Roku/i.test(text)) {
        const locationMatch = /LOCATION:\s*http:\/\/(\d{1,3}(?:\.\d{1,3}){3}):8060/i.exec(text);
        const candidateIp = locationMatch ? locationMatch[1] : rinfo.address;
        const validIp = validatePrivateLanIp(candidateIp);
        if (validIp) {
          discovered.add(validIp);
        }
      }
    });

    const sendProbe = () => {
      try {
        socket.setBroadcast(true);
        if (bindAddress) {
          try {
            socket.setMulticastInterface(bindAddress);
          } catch {
            // Ignore if kernel rejects explicit multicast interface
          }
        }
        socket.send(ssdpPayload, 0, ssdpPayload.length, 1900, '239.255.255.250');
        setTimeout(() => {
          if (!finished) {
            try {
              socket.send(ssdpPayload, 0, ssdpPayload.length, 1900, '239.255.255.250');
            } catch {
              // Ignore if closing
            }
          }
        }, 400);
      } catch {
        clearTimeout(timer);
        finish();
      }
    };

    try {
      if (bindAddress) {
        socket.bind(0, bindAddress, sendProbe);
      } else {
        socket.bind(0, sendProbe);
      }
    } catch {
      clearTimeout(timer);
      finish();
    }
  });
}

async function discoverRokusViaSsdp(durationMs = 2200): Promise<string[]> {
  const lanInterfaces = getLocalLanInterfaces();
  const bindTargets: Array<string | null> = [
    null,
    ...lanInterfaces.map((iface) => iface.address),
  ];

  const batches = await Promise.all(
    bindTargets.map((addr) => discoverRokusOnInterface(addr, durationMs))
  );

  const unique = new Set<string>();
  for (const ips of batches) {
    for (const ip of ips) unique.add(ip);
  }
  return Array.from(unique);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stopExistingBackgroundProcess(): boolean {
  try {
    if (!fs.existsSync(PID_FILE)) return false;
    const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
    if (Number.isInteger(pid) && pid > 1 && pid !== process.pid) {
      process.kill(pid, 'SIGTERM');
      fs.unlinkSync(PID_FILE);
      return true;
    }
  } catch {
    try {
      if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    } catch {
      // Ignore cleanup error
    }
  }
  return false;
}

/**
 * When running in production on a standalone Linux/macOS host (not inside AI Studio or Cloud Run),
 * automatically detach into the background so `NODE_ENV=production PORT=2000 npm start`
 * returns the shell prompt immediately.
 */
function maybeDaemonize(): boolean {
  if (process.argv.includes('--stop')) {
    const stopped = stopExistingBackgroundProcess();
    console.log(stopped ? 'Stopped running RokuDeck background server.' : 'No running RokuDeck PID found.');
    return true;
  }

  const isProd = process.env.NODE_ENV === 'production';
  const isCloudOrPreview = Boolean(process.env.APP_URL || process.env.K_SERVICE);
  const isForegroundForced =
    process.env.FOREGROUND === '1' ||
    process.env.FOREGROUND === 'true' ||
    process.argv.includes('--foreground');
  const isAlreadyDaemonChild = process.env.ROKUDECK_DAEMON_CHILD === '1';

  if (!isProd || isCloudOrPreview || isForegroundForced || isAlreadyDaemonChild) {
    return false;
  }

  stopExistingBackgroundProcess();

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(HOME_CONFIG_DIR, { recursive: true });
  const logFd = fs.openSync(LOG_FILE, 'a');

  const child = spawn(process.execPath, [__filename], {
    detached: true,
    cwd: __dirname,
    stdio: ['ignore', logFd, logFd],
    env: {
      ...process.env,
      ROKUDECK_DAEMON_CHILD: '1',
    },
  });

  if (child.pid) {
    fs.writeFileSync(PID_FILE, String(child.pid), 'utf8');
  }

  child.unref();
  const port = Number(process.env.PORT) || 2000;
  console.log(`RokuDeck started in the background (PID ${child.pid}) on http://0.0.0.0:${port}`);
  console.log(`Saved config: ${HOME_CONFIG_FILE}`);
  console.log(`Server logs:  ${LOG_FILE}`);
  console.log(`To stop:      npm stop`);
  return true;
}

let keepAliveTimer: NodeJS.Timeout | null = null;

function normalizeKeepAlive(raw?: Partial<KeepAliveConfig>): KeepAliveConfig {
  const intervalCandidate = Number(raw?.intervalMinutes);
  const intervalMinutes: 1 | 5 | 10 | 15 = ALLOWED_KEEP_ALIVE_INTERVALS.has(
    intervalCandidate as 1 | 5 | 10 | 15
  )
    ? (intervalCandidate as 1 | 5 | 10 | 15)
    : DEFAULT_KEEP_ALIVE.intervalMinutes;

  const key: KeepAliveKey = ALLOWED_KEEP_ALIVE_KEYS.has(raw?.key as KeepAliveKey)
    ? (raw?.key as KeepAliveKey)
    : DEFAULT_KEEP_ALIVE.key;

  return {
    enabled: Boolean(raw?.enabled),
    intervalMinutes,
    key,
    lastPulseAt: typeof raw?.lastPulseAt === 'number' ? raw.lastPulseAt : undefined,
    lastPulseSummary:
      typeof raw?.lastPulseSummary === 'string'
        ? safeShortString(raw.lastPulseSummary, 100, '')
        : undefined,
  };
}

async function runKeepAlivePulse(ipsOverride?: string[]): Promise<{
  keepAlive: KeepAliveConfig;
  results: Array<{ ip: string; ok: boolean; status: number; elapsedMs: number; error?: string }>;
}> {
  const cfg = readServerConfig();
  const keepAlive = normalizeKeepAlive(cfg.keepAlive);
  const slotIps = (
    Array.isArray(cfg.devices) && cfg.devices.length > 0 ? cfg.devices : INITIAL_SERVER_DEVICES
  )
    .map((d) => validatePrivateLanIp(d.ip))
    .filter((ip): ip is string => Boolean(ip));

  const targetIps =
    Array.isArray(ipsOverride) && ipsOverride.length > 0 ? ipsOverride : slotIps;

  const results = await Promise.all(
    targetIps.map(async (ip) => {
      const wakeRes = await fetchRoku(ip, '/keypress/PowerOn', 'POST', COMMAND_TIMEOUT_MS);
      if (keepAlive.key === 'PowerOn' || !wakeRes.ok) {
        return {
          ip,
          ok: wakeRes.ok,
          status: wakeRes.status,
          elapsedMs: wakeRes.elapsedMs,
          error: wakeRes.error,
        };
      }
      await sleep(120);
      const keyRes = await fetchRoku(
        ip,
        `/keypress/${encodeURIComponent(keepAlive.key)}`,
        'POST',
        COMMAND_TIMEOUT_MS
      );
      return {
        ip,
        ok: keyRes.ok,
        status: keyRes.status,
        elapsedMs: wakeRes.elapsedMs + keyRes.elapsedMs,
        error: keyRes.error,
      };
    })
  );

  const succeeded = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const summary =
    targetIps.length === 0
      ? 'No target IPs'
      : failed.length === 0
      ? `${succeeded}/${targetIps.length} awake`
      : `${succeeded}/${targetIps.length} awake (${failed[0]?.error || 'unreachable'})`;

  const updatedKeepAlive: KeepAliveConfig = {
    ...keepAlive,
    lastPulseAt: Date.now(),
    lastPulseSummary: summary.slice(0, 100),
  };

  try {
    writeServerConfig({
      ...readServerConfig(),
      keepAlive: updatedKeepAlive,
      updatedAt: Date.now(),
    });
  } catch {
    // Ignore disk write failure
  }

  return { keepAlive: updatedKeepAlive, results };
}

function syncKeepAliveScheduler(): void {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  const keepAlive = normalizeKeepAlive(readServerConfig().keepAlive);
  if (!keepAlive.enabled) return;

  keepAliveTimer = setInterval(() => {
    runKeepAlivePulse().catch(() => {});
  }, keepAlive.intervalMinutes * 60_000);
}

async function createServer() {
  if (maybeDaemonize()) {
    return;
  }

  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const lanInterfaces = getLocalLanInterfaces();
    res.json({
      ok: true,
      hostname: os.hostname(),
      ecpPort: ROKU_ECP_PORT,
      configPath: HOME_CONFIG_FILE,
      passcodeRequired: Boolean(getConfiguredPasscode()),
      lanInterfaces,
      likelyHomeLan: lanInterfaces.some(
        (iface) => iface.subnetPrefix.startsWith('192.168.') || iface.subnetPrefix.startsWith('10.')
      ),
    });
  });

  app.get('/api/config', requirePasscodeIfConfigured, (_req: Request, res: Response) => {
    res.json(readServerConfig());
  });

  app.put('/api/config', requirePasscodeIfConfigured, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const existing = readServerConfig();
    const nextConfig: ServerPersistedConfig = {
      ...existing,
      updatedAt: Date.now(),
    };

    if (typeof body?.activeDeviceId === 'string') {
      nextConfig.activeDeviceId = safeShortString(body.activeDeviceId, 24, 'roku-1');
    }

    if (Array.isArray(body?.devices) && body.devices.length === 4) {
      const sanitizedDevices: StoredDeviceSlot[] = [];
      for (let idx = 0; idx < 4; idx++) {
        const raw = body.devices[idx] as Record<string, unknown> | undefined;
        const slot = (idx + 1) as 1 | 2 | 3 | 4;
        const fallbackIp = existing.devices?.[idx]?.ip || `192.168.1.${101 + idx}`;
        const ip = validatePrivateLanIp(raw?.ip) || fallbackIp;
        sanitizedDevices.push({
          id: safeShortString(raw?.id, 24, `roku-${slot}`),
          slot,
          name: safeShortString(raw?.name, 40, `Roku Ultra ${slot}`),
          room: safeShortString(raw?.room, 24, `Room ${slot}`),
          ip,
          model: safeShortString(raw?.model, 48, 'Roku Ultra'),
          softwareVersion: safeShortString(raw?.softwareVersion, 24, '14.0'),
        });
      }
      nextConfig.devices = sanitizedDevices;
    }

    if (Array.isArray(body?.macros)) {
      const sanitizedMacros: StoredMacro[] = [];
      for (const rawMacro of body.macros.slice(0, 20)) {
        if (typeof rawMacro !== 'object' || rawMacro === null) continue;
        const m = rawMacro as Record<string, unknown>;
        const rawSteps = Array.isArray(m.steps) ? m.steps.slice(0, 15) : [];
        const validSteps: StoredMacroStep[] = [];
        for (const rawStep of rawSteps) {
          if (typeof rawStep !== 'object' || rawStep === null) continue;
          const s = rawStep as Record<string, unknown>;
          const delayMs = Math.min(Math.max(Number(s.delayMs) || 250, 50), 3000);
          if (s.type === 'key') {
            const key = validateEcpKey(s.value);
            if (key) {
              validSteps.push({
                type: 'key',
                value: key,
                label: safeShortString(s.label, 32, key),
                delayMs,
              });
            }
          } else if (s.type === 'launch') {
            const appId = validateAppId(s.value);
            if (appId) {
              validSteps.push({
                type: 'launch',
                value: appId,
                label: safeShortString(s.label, 32, `Launch ${appId}`),
                delayMs,
              });
            }
          }
        }
        if (validSteps.length > 0) {
          sanitizedMacros.push({
            id: safeShortString(m.id, 36, `macro-${sanitizedMacros.length + 1}`),
            name: safeShortString(m.name, 40, 'Custom Macro'),
            description: safeShortString(m.description, 100, 'Custom Roku routine'),
            targetAll: Boolean(m.targetAll),
            steps: validSteps,
          });
        }
      }
      nextConfig.macros = sanitizedMacros;
    }

    try {
      writeServerConfig(nextConfig);
      res.json({ ok: true, config: nextConfig });
    } catch {
      res.status(500).json({ error: 'Could not persist configuration on server.' });
    }
  });

  app.get('/api/roku/discover', requirePasscodeIfConfigured, async (_req: Request, res: Response) => {
    const ips = await discoverRokusViaSsdp(2200);
    const devices: StoredDiscoveredDevice[] = await Promise.all(
      ips.map(async (ip) => {
        const infoRes = await fetchRoku(ip, '/query/device-info', 'GET', STATUS_TIMEOUT_MS);
        const info = infoRes.ok ? parseDeviceInfoXml(infoRes.text) : {};
        return {
          ip,
          name: info.userDeviceName || info.friendlyDeviceName || info.modelName || `Roku (${ip})`,
          modelName: info.modelName || 'Roku Ultra',
          modelNumber: info.modelNumber || '',
          serialNumber: info.serialNumber || '',
          powerMode: info.powerMode || 'PowerOn',
          softwareVersion: info.softwareVersion || '',
          supportsFindRemote: Boolean(info.supportsFindRemote),
        };
      })
    );

    const savedConfig = mergeDiscoveredIntoServerConfig(devices);

    res.json({
      devices,
      savedConfig,
      lanInterfaces: getLocalLanInterfaces(),
    });
  });

  app.post('/api/roku/scan', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const prefix = validateSubnetPrefix(req.body?.subnet);
    if (!prefix) {
      res.status(400).json({ error: 'Provide a valid private LAN /24 prefix (e.g. 192.168.1 or 10.0.0).' });
      return;
    }

    const found: StoredDiscoveredDevice[] = [];
    const hosts: string[] = [];
    for (let i = 1; i <= 254; i++) {
      hosts.push(`${prefix}.${i}`);
    }

    const BATCH_SIZE = 32;
    for (let i = 0; i < hosts.length; i += BATCH_SIZE) {
      const batch = hosts.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (ip) => {
          const r = await fetchRoku(ip, '/query/device-info', 'GET', SCAN_TIMEOUT_MS);
          if (!r.ok || !r.text.includes('<device-info>')) return null;
          const info = parseDeviceInfoXml(r.text);
          return {
            ip,
            name: info.userDeviceName || info.friendlyDeviceName || info.modelName || `Roku (${ip})`,
            modelName: info.modelName || 'Roku Device',
            modelNumber: info.modelNumber || '',
            serialNumber: info.serialNumber || '',
            powerMode: info.powerMode || 'PowerOn',
            softwareVersion: info.softwareVersion || '',
            supportsFindRemote: Boolean(info.supportsFindRemote),
          };
        })
      );

      for (const item of batchResults) {
        if (item) found.push(item);
      }
    }

    const savedConfig = mergeDiscoveredIntoServerConfig(found);

    res.json({ subnet: prefix, devices: found, savedConfig });
  });

  app.post('/api/roku/keypress', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const key = validateEcpKey(req.body?.key);
    const actionRaw = typeof req.body?.action === 'string' ? req.body.action : 'keypress';
    const action = actionRaw === 'keydown' || actionRaw === 'keyup' ? actionRaw : 'keypress';

    if (!key) {
      res.status(400).json({ error: 'Invalid Roku key command.' });
      return;
    }

    const rawIps: unknown[] = Array.isArray(req.body?.ips)
      ? req.body.ips.slice(0, 8)
      : req.body?.ip
      ? [req.body.ip]
      : [];

    const ips = rawIps
      .map((item) => validatePrivateLanIp(item))
      .filter((ip): ip is string => Boolean(ip));

    if (ips.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid private LAN IP address (e.g. 192.168.1.101).' });
      return;
    }

    const results = await Promise.all(
      ips.map(async (ip) => {
        const result = await fetchRoku(ip, `/${action}/${encodeURIComponent(key)}`, 'POST', COMMAND_TIMEOUT_MS);
        return { ip, ok: result.ok, status: result.status, elapsedMs: result.elapsedMs, error: result.error };
      })
    );

    res.json({ key, action, results });
  });

  app.post('/api/roku/text', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const rawText: string =
      typeof req.body?.text === 'string'
        ? req.body.text.replace(/[\x00-\x1f\x7f]/g, '')
        : '';
    const submit = Boolean(req.body?.submit);
    if (!rawText || rawText.length > 120) {
      res.status(400).json({ error: 'Text must be between 1 and 120 printable characters.' });
      return;
    }

    const rawIps: unknown[] = Array.isArray(req.body?.ips)
      ? req.body.ips.slice(0, 8)
      : req.body?.ip
      ? [req.body.ip]
      : [];

    const ips = rawIps
      .map((item) => validatePrivateLanIp(item))
      .filter((ip): ip is string => Boolean(ip));

    if (ips.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid private LAN IP address.' });
      return;
    }

    const chars: string[] = Array.from(rawText);
    const results = await Promise.all(
      ips.map(async (ip) => {
        const started = Date.now();
        for (const ch of chars) {
          const encoded = encodeURIComponent(ch);
          const r = await fetchRoku(ip, `/keypress/Lit_${encoded}`, 'POST', COMMAND_TIMEOUT_MS);
          if (!r.ok) {
            return { ip, ok: false, elapsedMs: Date.now() - started, error: r.error || `HTTP ${r.status}` };
          }
          await sleep(40);
        }
        if (submit) {
          await sleep(60);
          await fetchRoku(ip, '/keypress/Enter', 'POST', COMMAND_TIMEOUT_MS);
        }
        return { ip, ok: true, elapsedMs: Date.now() - started };
      })
    );

    res.json({ sentLength: chars.length, submit, results });
  });

  app.post('/api/roku/launch', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const appId = validateAppId(req.body?.appId);
    if (!appId) {
      res.status(400).json({ error: 'Invalid Roku channel ID.' });
      return;
    }

    const rawIps: unknown[] = Array.isArray(req.body?.ips)
      ? req.body.ips.slice(0, 8)
      : req.body?.ip
      ? [req.body.ip]
      : [];

    const ips = rawIps
      .map((item) => validatePrivateLanIp(item))
      .filter((ip): ip is string => Boolean(ip));

    if (ips.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid private LAN IP address.' });
      return;
    }

    const results = await Promise.all(
      ips.map(async (ip) => {
        const r = await fetchRoku(ip, `/launch/${encodeURIComponent(appId)}`, 'POST', COMMAND_TIMEOUT_MS);
        return { ip, ok: r.ok, status: r.status, elapsedMs: r.elapsedMs, error: r.error };
      })
    );

    res.json({ appId, results });
  });

  app.post('/api/roku/macro', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const rawIps: unknown[] = Array.isArray(req.body?.ips) ? req.body.ips.slice(0, 8) : [];
    const ips = rawIps
      .map((item) => validatePrivateLanIp(item))
      .filter((ip): ip is string => Boolean(ip));

    const rawSteps: unknown[] = Array.isArray(req.body?.steps) ? req.body.steps.slice(0, 15) : [];
    if (ips.length === 0 || rawSteps.length === 0) {
      res.status(400).json({ error: 'Provide valid target LAN IPs and at least one macro step.' });
      return;
    }

    const validatedSteps: Array<{ type: 'key' | 'launch'; value: string; delayMs: number }> = [];
    for (const s of rawSteps) {
      if (typeof s !== 'object' || s === null) continue;
      const stepObj = s as Record<string, unknown>;
      const delayMs = Math.min(Math.max(Number(stepObj.delayMs) || 250, 50), 3000);
      if (stepObj.type === 'key') {
        const key = validateEcpKey(stepObj.value);
        if (key) validatedSteps.push({ type: 'key', value: key, delayMs });
      } else if (stepObj.type === 'launch') {
        const appId = validateAppId(stepObj.value);
        if (appId) validatedSteps.push({ type: 'launch', value: appId, delayMs });
      }
    }

    if (validatedSteps.length === 0) {
      res.status(400).json({ error: 'No valid macro steps provided.' });
      return;
    }

    const stepOutcomes: Array<{ step: string; succeeded: number; failed: number }> = [];
    for (const step of validatedSteps) {
      const endpoint =
        step.type === 'key'
          ? `/keypress/${encodeURIComponent(step.value)}`
          : `/launch/${encodeURIComponent(step.value)}`;

      const outcomes = await Promise.all(
        ips.map((ip) => fetchRoku(ip, endpoint, 'POST', COMMAND_TIMEOUT_MS))
      );
      stepOutcomes.push({
        step: `${step.type}:${step.value}`,
        succeeded: outcomes.filter((o) => o.ok).length,
        failed: outcomes.filter((o) => !o.ok).length,
      });
      await sleep(step.delayMs);
    }

    res.json({ ok: true, ips, stepOutcomes });
  });

  app.get('/api/roku/status', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const ip = validatePrivateLanIp(req.query.ip);
    if (!ip) {
      res.status(400).json({ error: 'Provide a valid private LAN IP address.' });
      return;
    }

    const [infoRes, activeRes, mediaRes] = await Promise.all([
      fetchRoku(ip, '/query/device-info', 'GET', STATUS_TIMEOUT_MS),
      fetchRoku(ip, '/query/active-app', 'GET', STATUS_TIMEOUT_MS),
      fetchRoku(ip, '/query/media-player', 'GET', STATUS_TIMEOUT_MS),
    ]);

    if (!infoRes.ok) {
      res.json({
        ip,
        reachable: false,
        elapsedMs: infoRes.elapsedMs,
        error: infoRes.error || `HTTP ${infoRes.status}`,
      });
      return;
    }

    const deviceInfo = parseDeviceInfoXml(infoRes.text);
    const activeApp = activeRes.ok ? parseActiveAppXml(activeRes.text) : { name: 'Home Screen' };
    const mediaPlayer = mediaRes.ok
      ? parseMediaPlayerXml(mediaRes.text)
      : { state: 'none', positionMs: 0, durationMs: 0 };

    res.json({
      ip,
      reachable: true,
      elapsedMs: infoRes.elapsedMs,
      deviceInfo,
      activeApp,
      mediaPlayer,
    });
  });

  app.get('/api/roku/apps', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const ip = validatePrivateLanIp(req.query.ip);
    if (!ip) {
      res.status(400).json({ error: 'Provide a valid private LAN IP address.' });
      return;
    }

    const appsRes = await fetchRoku(ip, '/query/apps', 'GET', STATUS_TIMEOUT_MS);
    if (!appsRes.ok) {
      res.status(502).json({ error: appsRes.error || 'Could not reach Roku device.' });
      return;
    }

    const apps = parseAppsXml(appsRes.text);
    res.json({ ip, apps });
  });

  app.get('/api/roku/icon', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const ip = validatePrivateLanIp(req.query.ip);
    const appId = validateAppId(req.query.appId);
    if (!ip || !appId) {
      res.status(400).send('Invalid parameters');
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), STATUS_TIMEOUT_MS);

    try {
      const upstream = await fetch(buildRokuUrl(ip, `/query/icon/${encodeURIComponent(appId)}`), {
        method: 'GET',
        redirect: 'error',
        signal: controller.signal,
      });

      const contentType = upstream.headers.get('content-type') || '';
      if (!upstream.ok || !/^image\/(png|jpeg|jpg|webp|gif)/i.test(contentType)) {
        res.status(404).send('Icon unavailable');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buf);
    } catch {
      res.status(404).send('Icon unavailable');
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/roku/keepalive', requirePasscodeIfConfigured, (_req: Request, res: Response) => {
    const keepAlive = normalizeKeepAlive(readServerConfig().keepAlive);
    res.json({ keepAlive });
  });

  app.post('/api/roku/keepalive', requirePasscodeIfConfigured, async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const existingCfg = readServerConfig();
    const prevKeepAlive = normalizeKeepAlive(existingCfg.keepAlive);

    const nextEnabled =
      typeof body.enabled === 'boolean' ? body.enabled : prevKeepAlive.enabled;
    const nextInterval = ALLOWED_KEEP_ALIVE_INTERVALS.has(
      Number(body.intervalMinutes) as 1 | 5 | 10 | 15
    )
      ? (Number(body.intervalMinutes) as 1 | 5 | 10 | 15)
      : prevKeepAlive.intervalMinutes;
    const nextKey = ALLOWED_KEEP_ALIVE_KEYS.has(body.key as KeepAliveKey)
      ? (body.key as KeepAliveKey)
      : prevKeepAlive.key;

    const updatedKeepAlive: KeepAliveConfig = {
      ...prevKeepAlive,
      enabled: nextEnabled,
      intervalMinutes: nextInterval,
      key: nextKey,
    };

    try {
      writeServerConfig({
        ...existingCfg,
        keepAlive: updatedKeepAlive,
        updatedAt: Date.now(),
      });
    } catch {
      res.status(500).json({ error: 'Could not persist Keep Alive settings.' });
      return;
    }

    syncKeepAliveScheduler();

    const shouldPulse = Boolean(body.pulseNow) || (!prevKeepAlive.enabled && nextEnabled);
    if (shouldPulse) {
      const rawIps: unknown[] = Array.isArray(body.ips) ? body.ips.slice(0, 8) : [];
      const ipsOverride = rawIps
        .map((item) => validatePrivateLanIp(item))
        .filter((ip): ip is string => Boolean(ip));
      const pulse = await runKeepAlivePulse(ipsOverride.length > 0 ? ipsOverride : undefined);
      res.json({ keepAlive: pulse.keepAlive, results: pulse.results });
      return;
    }

    res.json({ keepAlive: updatedKeepAlive, results: [] });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 2000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RokuDeck LAN relay server listening on http://0.0.0.0:${PORT}`);
    syncKeepAliveScheduler();
    const initialKeepAlive = normalizeKeepAlive(readServerConfig().keepAlive);
    if (initialKeepAlive.enabled) {
      console.log(
        `Keep Alive enabled (every ${initialKeepAlive.intervalMinutes}m using ${initialKeepAlive.key})`
      );
      setTimeout(() => {
        runKeepAlivePulse().catch(() => {});
      }, 3000);
    }
  });

  // Keep port 3000 active for the AI Studio dev preview proxy when running in AI Studio
  if (process.env.APP_URL && PORT !== 3000 && !isProd) {
    const previewServer = app.listen(3000, '0.0.0.0', () => {
      console.log('RokuDeck AI Studio preview listener active on http://0.0.0.0:3000');
    });
    previewServer.on('error', () => {
      // Ignore if port 3000 is already bound
    });
  }
}

createServer().catch((err) => {
  console.error('Failed to start RokuDeck server:', err);
  process.exit(1);
});
