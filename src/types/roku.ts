export type TransportMode = 'relay' | 'practice';

export type ViewTab = 'remote' | 'quad' | 'channels' | 'setup';

export type RokuKey =
  | 'Home'
  | 'Rev'
  | 'Fwd'
  | 'Play'
  | 'Select'
  | 'Left'
  | 'Right'
  | 'Down'
  | 'Up'
  | 'Back'
  | 'InstantReplay'
  | 'Info'
  | 'Backspace'
  | 'Search'
  | 'Enter'
  | 'FindRemote'
  | 'VolumeDown'
  | 'VolumeMute'
  | 'VolumeUp'
  | 'PowerOff'
  | 'PowerOn'
  | 'Power'
  | 'ChannelUp'
  | 'ChannelDown'
  | 'InputTuner'
  | 'InputHDMI1'
  | 'InputHDMI2'
  | 'InputHDMI3'
  | 'InputHDMI4'
  | 'InputAV1';

export interface RokuChannel {
  id: string;
  name: string;
  category: 'Streaming' | 'Live TV' | 'Music' | 'Media' | 'Sports' | 'Installed';
  accent: string;
  monogram: string;
  pinned?: boolean;
  version?: string;
  fromDevice?: boolean;
}

export interface RokuDevice {
  id: string;
  slot: 1 | 2 | 3 | 4;
  name: string;
  room: string;
  ip: string;
  model: string;
  softwareVersion: string;
  reachable: boolean | null;
  powerState: 'PowerOn' | 'DisplayOff' | 'Standby' | 'Unknown';
  activeApp: string;
  activeAppId?: string;
  playbackState: 'play' | 'pause' | 'none';
  volumeLevel: number;
  muted: boolean;
  findRemoteActive?: boolean;
  lastCheckedAt?: number;
  lastError?: string;
  installedApps: RokuChannel[];
}

export interface DiscoveredRoku {
  ip: string;
  name: string;
  modelName: string;
  modelNumber: string;
  serialNumber: string;
  powerMode: string;
  softwareVersion: string;
  supportsFindRemote: boolean;
}

export interface MacroStep {
  type: 'key' | 'launch';
  value: string;
  label: string;
  delayMs: number;
}

export interface RokuMacro {
  id: string;
  name: string;
  description: string;
  targetAll: boolean;
  steps: MacroStep[];
}

export interface CommandFeedback {
  id: number;
  label: string;
  targets: string[];
  status: 'ok' | 'direct' | 'simulated' | 'error';
  detail: string;
  timestamp: number;
}

export interface LanInterfaceInfo {
  name: string;
  address: string;
  subnetPrefix: string;
}

export type KeepAliveKey = 'Backspace' | 'PowerOn' | 'InstantReplay' | 'Info';

export interface KeepAliveState {
  enabled: boolean;
  intervalMinutes: 1 | 5 | 10 | 15;
  key: KeepAliveKey;
  lastPulseAt?: number;
  lastPulseSummary?: string;
}
