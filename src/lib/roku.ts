import type {
  DiscoveredRoku,
  KeepAliveKey,
  KeepAliveState,
  LanInterfaceInfo,
  MacroStep,
  RokuChannel,
  RokuDevice,
  RokuKey,
  RokuMacro,
  TransportMode,
} from '../types/roku';

export const DEFAULT_KEEP_ALIVE: KeepAliveState = {
  enabled: false,
  intervalMinutes: 5,
  key: 'Backspace',
};

export const ROKU_ECP_PORT = 8060;

export const DEFAULT_CHANNELS: RokuChannel[] = [
  { id: '12', name: 'Netflix', category: 'Streaming', accent: '#E50914', monogram: 'NF', pinned: true },
  { id: '837', name: 'YouTube', category: 'Streaming', accent: '#FF0000', monogram: 'YT', pinned: true },
  { id: '13', name: 'Prime Video', category: 'Streaming', accent: '#00A8E1', monogram: 'PV', pinned: true },
  { id: '291097', name: 'Disney+', category: 'Streaming', accent: '#113CCF', monogram: 'D+', pinned: true },
  { id: '61322', name: 'Max', category: 'Streaming', accent: '#002BE7', monogram: 'MX', pinned: true },
  { id: '2285', name: 'Hulu', category: 'Streaming', accent: '#1CE783', monogram: 'HL', pinned: true },
  { id: '551012', name: 'Apple TV', category: 'Streaming', accent: '#94A3B8', monogram: 'TV', pinned: true },
  { id: '13535', name: 'Plex', category: 'Media', accent: '#E5A00D', monogram: 'PX', pinned: true },
  { id: '22297', name: 'Spotify', category: 'Music', accent: '#1DB954', monogram: 'SP', pinned: false },
  { id: '151908', name: 'The Roku Channel', category: 'Live TV', accent: '#8B5CF6', monogram: 'RC', pinned: false },
  { id: '593099', name: 'Peacock', category: 'Streaming', accent: '#F59E0B', monogram: 'PK', pinned: false },
  { id: '31440', name: 'Paramount+', category: 'Streaming', accent: '#0064FF', monogram: 'P+', pinned: false },
  { id: '195316', name: 'YouTube TV', category: 'Live TV', accent: '#DC2626', monogram: 'YV', pinned: false },
  { id: '34376', name: 'ESPN', category: 'Sports', accent: '#C8102E', monogram: 'ES', pinned: false },
  { id: '14', name: 'MLB.TV', category: 'Sports', accent: '#041E42', monogram: 'ML', pinned: false },
  { id: '41468', name: 'Tubi', category: 'Streaming', accent: '#FA382F', monogram: 'TB', pinned: false },
];

export const DEFAULT_DEVICES: RokuDevice[] = [
  {
    id: 'roku-1',
    slot: 1,
    name: 'Living Room Ultra',
    room: 'Living Room',
    ip: '192.168.1.101',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
    reachable: null,
    powerState: 'PowerOn',
    activeApp: 'Home Screen',
    playbackState: 'none',
    volumeLevel: 42,
    muted: false,
    installedApps: [],
  },
  {
    id: 'roku-2',
    slot: 2,
    name: 'Theater Ultra',
    room: 'Home Theater',
    ip: '192.168.1.102',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
    reachable: null,
    powerState: 'PowerOn',
    activeApp: 'Netflix',
    activeAppId: '12',
    playbackState: 'play',
    volumeLevel: 55,
    muted: false,
    installedApps: [],
  },
  {
    id: 'roku-3',
    slot: 3,
    name: 'Primary Bedroom',
    room: 'Bedroom',
    ip: '192.168.1.103',
    model: 'Roku Ultra 4800X',
    softwareVersion: '14.0',
    reachable: null,
    powerState: 'DisplayOff',
    activeApp: 'Home Screen',
    playbackState: 'none',
    volumeLevel: 28,
    muted: false,
    installedApps: [],
  },
  {
    id: 'roku-4',
    slot: 4,
    name: 'Office Monitor',
    room: 'Office',
    ip: '192.168.1.104',
    model: 'Roku Ultra 4802X',
    softwareVersion: '14.0',
    reachable: null,
    powerState: 'PowerOn',
    activeApp: 'YouTube',
    activeAppId: '837',
    playbackState: 'pause',
    volumeLevel: 34,
    muted: false,
    installedApps: [],
  },
];

export const DEFAULT_MACROS: RokuMacro[] = [
  {
    id: 'macro-movie',
    name: 'Movie Night',
    description: 'Wake active Roku and launch Netflix',
    targetAll: false,
    steps: [
      { type: 'key', value: 'PowerOn', label: 'Power On', delayMs: 400 },
      { type: 'launch', value: '12', label: 'Launch Netflix', delayMs: 300 },
    ],
  },
  {
    id: 'macro-mute-all',
    name: 'Mute All 4',
    description: 'Toggle mute across all four Roku Ultras',
    targetAll: true,
    steps: [{ type: 'key', value: 'VolumeMute', label: 'Mute', delayMs: 150 }],
  },
  {
    id: 'macro-home-all',
    name: 'Reset All Home',
    description: 'Return every Roku Ultra to its Home Screen',
    targetAll: true,
    steps: [{ type: 'key', value: 'Home', label: 'Home', delayMs: 200 }],
  },
  {
    id: 'macro-goodnight',
    name: 'All TVs Off',
    description: 'Exit active streams and power off all 4 TVs',
    targetAll: true,
    steps: [
      { type: 'key', value: 'Home', label: 'Home', delayMs: 350 },
      { type: 'key', value: 'PowerOff', label: 'Power Off', delayMs: 250 },
    ],
  },
];

// In-memory passcode token (never written to localStorage)
let activeRelayPasscode = '';

export function setRelayPasscode(passcode: string): void {
  activeRelayPasscode = passcode.trim();
}

export function getRelayIconUrl(ip: string, appId: string): string {
  const params = new URLSearchParams({ ip, appId });
  if (activeRelayPasscode) {
    params.set('token', activeRelayPasscode);
  }
  return `/api/roku/icon?${params.toString()}`;
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (activeRelayPasscode) {
    headers.Authorization = `Bearer ${activeRelayPasscode}`;
  }
  return headers;
}

export function isPrivateLanIp(raw: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(raw.trim());
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number);
  if ([a, b, c, d].some((o) => Number.isNaN(o) || o < 0 || o > 255)) return false;
  if (d === 0 || d === 255) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

let audioCtx: AudioContext | null = null;

export function playTactileClick(accent = false): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 520 : 340, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, audioCtx.currentTime + 0.025);
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.028);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.03);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export interface ServerHealthInfo {
  ok: boolean;
  hostname?: string;
  passcodeRequired: boolean;
  lanInterfaces: LanInterfaceInfo[];
  likelyHomeLan: boolean;
}

export async function fetchServerHealth(): Promise<ServerHealthInfo> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { ok: false, passcodeRequired: false, lanInterfaces: [], likelyHomeLan: false };
    }
    return await res.json();
  } catch {
    return { ok: false, passcodeRequired: false, lanInterfaces: [], likelyHomeLan: false };
  }
}

export interface ServerConfigPayload {
  devices?: Array<{
    id: string;
    slot: 1 | 2 | 3 | 4;
    name: string;
    room: string;
    ip: string;
    model: string;
    softwareVersion?: string;
  }>;
  discovered?: DiscoveredRoku[];
  macros?: RokuMacro[];
  activeDeviceId?: string;
  keepAlive?: KeepAliveState;
  updatedAt?: number;
}

export async function fetchServerConfig(): Promise<
  ServerConfigPayload & {
    ok: boolean;
    unauthorized?: boolean;
  }
> {
  try {
    const res = await fetch('/api/config', { headers: buildAuthHeaders() });
    if (res.status === 401) return { ok: false, unauthorized: true };
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return { ok: true, ...data };
  } catch {
    return { ok: false };
  }
}

export async function saveServerConfig(
  devices: RokuDevice[],
  macros: RokuMacro[],
  activeDeviceId?: string
): Promise<{ ok: boolean; unauthorized?: boolean }> {
  try {
    const payload = {
      activeDeviceId,
      devices: devices.map((d) => ({
        id: d.id,
        slot: d.slot,
        name: d.name,
        room: d.room,
        ip: d.ip,
        model: d.model,
        softwareVersion: d.softwareVersion,
      })),
      macros,
    };
    const res = await fetch('/api/config', {
      method: 'PUT',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (res.status === 401) return { ok: false, unauthorized: true };
    return { ok: res.ok };
  } catch {
    return { ok: false };
  }
}

export async function discoverLanRokus(): Promise<{
  devices: DiscoveredRoku[];
  savedConfig?: ServerConfigPayload;
  lanInterfaces: LanInterfaceInfo[];
}> {
  const res = await fetch('/api/roku/discover', { headers: buildAuthHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Discovery request failed');
  return data;
}

export async function scanLanSubnet(subnet: string): Promise<{
  subnet: string;
  devices: DiscoveredRoku[];
  savedConfig?: ServerConfigPayload;
}> {
  const res = await fetch('/api/roku/scan', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ subnet }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Subnet scan failed');
  return data;
}

export async function probeDeviceStatus(ip: string): Promise<{
  reachable: boolean;
  elapsedMs: number;
  error?: string;
  deviceInfo?: {
    modelName?: string;
    modelNumber?: string;
    userDeviceName?: string;
    friendlyDeviceName?: string;
    softwareVersion?: string;
    powerMode?: string;
  };
  activeApp?: { id?: string; name: string };
  mediaPlayer?: { state: string; positionMs: number; durationMs: number };
}> {
  const res = await fetch(`/api/roku/status?ip=${encodeURIComponent(ip)}`, {
    headers: buildAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    return { reachable: false, elapsedMs: 0, error: data.error || 'Status check failed' };
  }
  return data;
}

export async function fetchDeviceApps(ip: string): Promise<RokuChannel[]> {
  const res = await fetch(`/api/roku/apps?ip=${encodeURIComponent(ip)}`, {
    headers: buildAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not fetch installed channels');
  const palette = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444'];
  return (data.apps || []).map((app: { id: string; name: string; version?: string }, idx: number) => {
    const known = DEFAULT_CHANNELS.find((c) => c.id === app.id);
    return {
      id: app.id,
      name: app.name,
      category: known ? known.category : 'Installed',
      accent: known ? known.accent : palette[idx % palette.length],
      monogram: app.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
        .slice(0, 2),
      version: app.version,
      fromDevice: true,
    };
  });
}

export interface SendCommandOutcome {
  ok: boolean;
  mode: TransportMode;
  succeededCount: number;
  failedCount: number;
  avgMs: number;
  statusCode?: number;
  error?: string;
  unauthorized?: boolean;
}

export async function sendKeyCommand(
  ips: string[],
  key: RokuKey,
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 12 };
  }

  const res = await fetch('/api/roku/keypress', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ips, key }),
  });
  const data = await res.json();
  if (res.status === 401) {
    return {
      ok: false,
      mode,
      succeededCount: 0,
      failedCount: ips.length,
      avgMs: 0,
      unauthorized: true,
      error: 'Passcode required',
    };
  }
  if (!res.ok) {
    return {
      ok: false,
      mode,
      succeededCount: 0,
      failedCount: ips.length,
      avgMs: 0,
      error: data.error || 'Relay request failed',
    };
  }
  const results: Array<{ ok: boolean; status?: number; elapsedMs: number; error?: string }> =
    data.results || [];
  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const avgMs = results.length
    ? Math.round(results.reduce((sum, r) => sum + (r.elapsedMs || 0), 0) / results.length)
    : 0;
  return {
    ok: succeeded.length > 0,
    mode,
    succeededCount: succeeded.length,
    failedCount: failed.length,
    avgMs,
    statusCode: failed[0]?.status || succeeded[0]?.status,
    error: failed[0]?.error || (failed[0]?.status ? `HTTP ${failed[0].status}` : undefined),
  };
}

export async function sendTextCommand(
  ips: string[],
  text: string,
  submit: boolean,
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 24 };
  }

  const res = await fetch('/api/roku/text', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ips, text, submit }),
  });
  const data = await res.json();
  if (res.status === 401) {
    return {
      ok: false,
      mode,
      succeededCount: 0,
      failedCount: ips.length,
      avgMs: 0,
      unauthorized: true,
      error: 'Passcode required',
    };
  }
  if (!res.ok) {
    return { ok: false, mode, succeededCount: 0, failedCount: ips.length, avgMs: 0, error: data.error };
  }
  const results: Array<{ ok: boolean; elapsedMs: number; error?: string }> = data.results || [];
  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const avgMs = results.length
    ? Math.round(results.reduce((sum, r) => sum + (r.elapsedMs || 0), 0) / results.length)
    : 0;
  return {
    ok: succeeded.length > 0,
    mode,
    succeededCount: succeeded.length,
    failedCount: failed.length,
    avgMs,
    error: failed[0]?.error,
  };
}

export async function sendLaunchCommand(
  ips: string[],
  appId: string,
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 18 };
  }

  const res = await fetch('/api/roku/launch', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ips, appId }),
  });
  const data = await res.json();
  if (res.status === 401) {
    return {
      ok: false,
      mode,
      succeededCount: 0,
      failedCount: ips.length,
      avgMs: 0,
      unauthorized: true,
      error: 'Passcode required',
    };
  }
  if (!res.ok) {
    return { ok: false, mode, succeededCount: 0, failedCount: ips.length, avgMs: 0, error: data.error };
  }
  const results: Array<{ ok: boolean; elapsedMs: number; error?: string }> = data.results || [];
  const succeeded = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);
  const avgMs = results.length
    ? Math.round(results.reduce((sum, r) => sum + (r.elapsedMs || 0), 0) / results.length)
    : 0;
  return {
    ok: succeeded.length > 0,
    mode,
    succeededCount: succeeded.length,
    failedCount: failed.length,
    avgMs,
    error: failed[0]?.error,
  };
}

export async function runMacroCommand(
  ips: string[],
  steps: MacroStep[],
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 32 };
  }

  const started = Date.now();
  const res = await fetch('/api/roku/macro', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ips, steps }),
  });
  const data = await res.json();
  if (res.status === 401) {
    return {
      ok: false,
      mode,
      succeededCount: 0,
      failedCount: ips.length,
      avgMs: 0,
      unauthorized: true,
      error: 'Passcode required',
    };
  }
  if (!res.ok) {
    return { ok: false, mode, succeededCount: 0, failedCount: ips.length, avgMs: 0, error: data.error };
  }
  const outcomes: Array<{ succeeded: number; failed: number }> = data.stepOutcomes || [];
  const totalSucceeded = outcomes.reduce((s, o) => s + o.succeeded, 0);
  const totalFailed = outcomes.reduce((s, o) => s + o.failed, 0);
  return {
    ok: totalSucceeded > 0,
    mode,
    succeededCount: totalSucceeded > 0 ? ips.length : 0,
    failedCount: totalFailed > 0 ? Math.min(ips.length, totalFailed) : 0,
    avgMs: Date.now() - started,
    error: totalSucceeded === 0 ? 'No Roku devices responded on the server LAN' : undefined,
  };
}

export async function fetchKeepAliveState(): Promise<{
  ok: boolean;
  keepAlive?: KeepAliveState;
  unauthorized?: boolean;
}> {
  try {
    const res = await fetch('/api/roku/keepalive', { headers: buildAuthHeaders() });
    if (res.status === 401) return { ok: false, unauthorized: true };
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return { ok: true, keepAlive: data.keepAlive };
  } catch {
    return { ok: false };
  }
}

export async function updateKeepAliveState(
  patch: {
    enabled?: boolean;
    intervalMinutes?: 1 | 5 | 10 | 15;
    key?: KeepAliveKey;
    pulseNow?: boolean;
    ips?: string[];
  },
  mode: TransportMode,
  current: KeepAliveState
): Promise<{
  ok: boolean;
  keepAlive: KeepAliveState;
  unauthorized?: boolean;
  error?: string;
}> {
  if (mode === 'practice') {
    const next: KeepAliveState = {
      ...current,
      enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
      intervalMinutes: patch.intervalMinutes ?? current.intervalMinutes,
      key: patch.key ?? current.key,
      lastPulseAt:
        patch.pulseNow || (!current.enabled && patch.enabled) ? Date.now() : current.lastPulseAt,
      lastPulseSummary:
        patch.pulseNow || (!current.enabled && patch.enabled)
          ? '4/4 awake (simulated)'
          : current.lastPulseSummary,
    };
    return { ok: true, keepAlive: next };
  }

  try {
    const res = await fetch('/api/roku/keepalive', {
      method: 'POST',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(patch),
    });
    if (res.status === 401) {
      return { ok: false, keepAlive: current, unauthorized: true, error: 'Passcode required' };
    }
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, keepAlive: current, error: data.error || 'Keep Alive update failed' };
    }
    return { ok: true, keepAlive: data.keepAlive };
  } catch {
    return { ok: false, keepAlive: current, error: 'Could not reach relay server' };
  }
}
