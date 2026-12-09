import type {
  DiscoveredRoku,
  LanInterfaceInfo,
  MacroStep,
  RokuChannel,
  RokuDevice,
  RokuKey,
  RokuMacro,
  TransportMode,
} from '../types/roku';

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
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

export async function fetchServerHealth(): Promise<{
  ok: boolean;
  lanInterfaces: LanInterfaceInfo[];
  likelyHomeLan: boolean;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, lanInterfaces: [], likelyHomeLan: false };
    return await res.json();
  } catch {
    return { ok: false, lanInterfaces: [], likelyHomeLan: false };
  }
}

export async function discoverLanRokus(): Promise<{
  devices: DiscoveredRoku[];
  lanInterfaces: LanInterfaceInfo[];
}> {
  const res = await fetch('/api/roku/discover');
  if (!res.ok) throw new Error('Discovery request failed');
  return await res.json();
}

export async function scanLanSubnet(subnet: string): Promise<{
  subnet: string;
  devices: DiscoveredRoku[];
}> {
  const res = await fetch('/api/roku/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const res = await fetch(`/api/roku/status?ip=${encodeURIComponent(ip)}`);
  const data = await res.json();
  if (!res.ok) {
    return { reachable: false, elapsedMs: 0, error: data.error || 'Status check failed' };
  }
  return data;
}

export async function fetchDeviceApps(ip: string): Promise<RokuChannel[]> {
  const res = await fetch(`/api/roku/apps?ip=${encodeURIComponent(ip)}`);
  if (!res.ok) throw new Error('Could not fetch installed channels');
  const data = await res.json();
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
  error?: string;
}

export async function sendKeyCommand(
  ips: string[],
  key: RokuKey,
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 12 };
  }

  if (mode === 'direct') {
    const started = Date.now();
    try {
      await Promise.all(
        ips.map((ip) =>
          fetch(`http://${ip}:${ROKU_ECP_PORT}/keypress/${encodeURIComponent(key)}`, {
            method: 'POST',
            mode: 'no-cors',
          })
        )
      );
      return {
        ok: true,
        mode,
        succeededCount: ips.length,
        failedCount: 0,
        avgMs: Date.now() - started,
      };
    } catch (err) {
      return {
        ok: false,
        mode,
        succeededCount: 0,
        failedCount: ips.length,
        avgMs: Date.now() - started,
        error:
          err instanceof Error
            ? `${err.message} (HTTPS pages block direct HTTP LAN calls — use LAN Server Relay on your home network)`
            : 'Direct browser ECP blocked',
      };
    }
  }

  const res = await fetch('/api/roku/keypress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ips, key }),
  });
  const data = await res.json();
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

export async function sendTextCommand(
  ips: string[],
  text: string,
  submit: boolean,
  mode: TransportMode
): Promise<SendCommandOutcome> {
  if (mode === 'practice') {
    return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: 24 };
  }

  if (mode === 'direct') {
    const started = Date.now();
    try {
      const chars = Array.from(text.slice(0, 120));
      for (const ch of chars) {
        await Promise.all(
          ips.map((ip) =>
            fetch(`http://${ip}:${ROKU_ECP_PORT}/keypress/Lit_${encodeURIComponent(ch)}`, {
              method: 'POST',
              mode: 'no-cors',
            })
          )
        );
        await new Promise((r) => setTimeout(r, 40));
      }
      if (submit) {
        await Promise.all(
          ips.map((ip) =>
            fetch(`http://${ip}:${ROKU_ECP_PORT}/keypress/Enter`, {
              method: 'POST',
              mode: 'no-cors',
            })
          )
        );
      }
      return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: Date.now() - started };
    } catch (err) {
      return {
        ok: false,
        mode,
        succeededCount: 0,
        failedCount: ips.length,
        avgMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'Direct text entry failed',
      };
    }
  }

  const res = await fetch('/api/roku/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ips, text, submit }),
  });
  const data = await res.json();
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

  if (mode === 'direct') {
    const started = Date.now();
    try {
      await Promise.all(
        ips.map((ip) =>
          fetch(`http://${ip}:${ROKU_ECP_PORT}/launch/${encodeURIComponent(appId)}`, {
            method: 'POST',
            mode: 'no-cors',
          })
        )
      );
      return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: Date.now() - started };
    } catch (err) {
      return {
        ok: false,
        mode,
        succeededCount: 0,
        failedCount: ips.length,
        avgMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'Direct launch failed',
      };
    }
  }

  const res = await fetch('/api/roku/launch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ips, appId }),
  });
  const data = await res.json();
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

  if (mode === 'direct') {
    const started = Date.now();
    try {
      for (const step of steps) {
        const endpoint =
          step.type === 'key'
            ? `/keypress/${encodeURIComponent(step.value)}`
            : `/launch/${encodeURIComponent(step.value)}`;
        await Promise.all(
          ips.map((ip) => fetch(`http://${ip}:${ROKU_ECP_PORT}${endpoint}`, { method: 'POST', mode: 'no-cors' }))
        );
        await new Promise((r) => setTimeout(r, step.delayMs));
      }
      return { ok: true, mode, succeededCount: ips.length, failedCount: 0, avgMs: Date.now() - started };
    } catch (err) {
      return {
        ok: false,
        mode,
        succeededCount: 0,
        failedCount: ips.length,
        avgMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'Direct macro failed',
      };
    }
  }

  const started = Date.now();
  const res = await fetch('/api/roku/macro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ips, steps }),
  });
  const data = await res.json();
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
    error: totalSucceeded === 0 ? 'No Roku devices responded on the LAN' : undefined,
  };
}
