import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { ChannelsView } from './components/ChannelsView';
import { CompanionPanel } from './components/CompanionPanel';
import { DeviceSidebar, type TargetScope } from './components/DeviceSidebar';
import { QuadDeckView } from './components/QuadDeckView';
import { RemoteHandset } from './components/RemoteHandset';
import { SetupView } from './components/SetupView';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_CHANNELS,
  DEFAULT_DEVICES,
  DEFAULT_KEEP_ALIVE,
  DEFAULT_MACROS,
  discoverLanRokus,
  fetchDeviceApps,
  fetchKeepAliveState,
  fetchServerConfig,
  fetchServerHealth,
  isPrivateLanIp,
  playTactileClick,
  probeDeviceStatus,
  runMacroCommand,
  saveServerConfig,
  scanLanSubnet,
  sendKeyCommand,
  sendLaunchCommand,
  sendTextCommand,
  setRelayPasscode,
  updateKeepAliveState,
} from './lib/roku';
import type {
  CommandFeedback,
  DiscoveredRoku,
  KeepAliveKey,
  KeepAliveState,
  LanInterfaceInfo,
  RokuChannel,
  RokuDevice,
  RokuKey,
  RokuMacro,
  TransportMode,
  ViewTab,
} from './types/roku';

const STORAGE_DEVICES_KEY = 'rokudeck.devices.v1';
const STORAGE_MACROS_KEY = 'rokudeck.macros.v1';
const STORAGE_PREFS_KEY = 'rokudeck.prefs.v1';

interface StoredPrefs {
  activeDeviceId: string;
  transportMode: TransportMode;
  keyboardEnabled: boolean;
  soundEnabled: boolean;
}

function loadStoredDevices(): RokuDevice[] {
  try {
    const raw = localStorage.getItem(STORAGE_DEVICES_KEY);
    if (!raw) return DEFAULT_DEVICES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 4) {
      return parsed;
    }
  } catch {
    // Ignore storage parse failures
  }
  return DEFAULT_DEVICES;
}

function loadStoredMacros(): RokuMacro[] {
  try {
    const raw = localStorage.getItem(STORAGE_MACROS_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Ignore storage parse failures
  }
  return DEFAULT_MACROS;
}

function loadStoredPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        activeDeviceId: typeof parsed.activeDeviceId === 'string' ? parsed.activeDeviceId : 'roku-1',
        transportMode: parsed.transportMode === 'practice' ? 'practice' : 'relay',
        keyboardEnabled: typeof parsed.keyboardEnabled === 'boolean' ? parsed.keyboardEnabled : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }
  } catch {
    // Ignore storage parse failures
  }
  return {
    activeDeviceId: 'roku-1',
    transportMode: 'relay',
    keyboardEnabled: true,
    soundEnabled: true,
  };
}

export default function App() {
  const initialPrefs = useMemo(() => loadStoredPrefs(), []);

  const [activeView, setActiveView] = useState<ViewTab>('remote');
  const [devices, setDevices] = useState<RokuDevice[]>(loadStoredDevices);
  const [macros, setMacros] = useState<RokuMacro[]>(loadStoredMacros);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(initialPrefs.activeDeviceId);
  const [targetScope, setTargetScope] = useState<TargetScope>('single');
  const [groupIds, setGroupIds] = useState<string[]>(['roku-1', 'roku-2']);
  const [transportMode, setTransportMode] = useState<TransportMode>(initialPrefs.transportMode);
  const [keyboardEnabled, setKeyboardEnabled] = useState<boolean>(initialPrefs.keyboardEnabled);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);

  const [activeKey, setActiveKey] = useState<RokuKey | null>(null);
  const [feedback, setFeedback] = useState<CommandFeedback | null>(null);
  const [sendingText, setSendingText] = useState(false);
  const [runningMacroId, setRunningMacroId] = useState<string | null>(null);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [syncingApps, setSyncingApps] = useState(false);

  const [serverHostname, setServerHostname] = useState<string | undefined>(undefined);
  const [lanInterfaces, setLanInterfaces] = useState<LanInterfaceInfo[]>([]);
  const [discovered, setDiscovered] = useState<DiscoveredRoku[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [scanningSubnet, setScanningSubnet] = useState(false);
  const [discoveryMessage, setDiscoveryMessage] = useState<string | null>(null);

  const [configLoadedFromServer, setConfigLoadedFromServer] = useState(false);
  const [configSynced, setConfigSynced] = useState(false);
  const [passcodeLocked, setPasscodeLocked] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [keepAlive, setKeepAlive] = useState<KeepAliveState>(DEFAULT_KEEP_ALIVE);
  const [updatingKeepAlive, setUpdatingKeepAlive] = useState(false);

  const keyFlashTimer = useRef<number | null>(null);
  const userModifiedConfigRef = useRef(false);

  const hydrateFromServer = useCallback(async () => {
    const serverCfg = await fetchServerConfig();
    if (serverCfg.unauthorized) {
      setPasscodeLocked(true);
      return false;
    }
    if (!serverCfg.ok) {
      return false;
    }

    setPasscodeLocked(false);
    setPasscodeError(null);

    if (serverCfg.devices && serverCfg.devices.length === 4) {
      setDevices((prev) =>
        serverCfg.devices!.map((srv, idx) => {
          const existing = prev[idx] || DEFAULT_DEVICES[idx];
          return {
            ...existing,
            id: srv.id,
            slot: srv.slot,
            name: srv.name,
            room: srv.room,
            ip: srv.ip,
            model: srv.model,
            softwareVersion: srv.softwareVersion || existing.softwareVersion,
          };
        })
      );
    } else {
      // Server has no saved config yet — push current browser config to server immediately
      const localDevices = loadStoredDevices();
      const localMacros = loadStoredMacros();
      await saveServerConfig(localDevices, localMacros, activeDeviceId);
    }

    if (serverCfg.discovered && serverCfg.discovered.length > 0) {
      setDiscovered(serverCfg.discovered);
    }

    if (serverCfg.macros && serverCfg.macros.length > 0) {
      setMacros(serverCfg.macros);
    }

    if (serverCfg.activeDeviceId) {
      setActiveDeviceId(serverCfg.activeDeviceId);
    }

    if (serverCfg.keepAlive) {
      setKeepAlive(serverCfg.keepAlive);
    }

    setConfigLoadedFromServer(true);
    setConfigSynced(true);
    return true;
  }, [activeDeviceId]);

  useEffect(() => {
    if (transportMode !== 'relay' || passcodeLocked || !configLoadedFromServer || !keepAlive.enabled) {
      return;
    }
    const timer = window.setInterval(async () => {
      const res = await fetchKeepAliveState();
      if (res.unauthorized) {
        setPasscodeLocked(true);
        return;
      }
      if (res.ok && res.keepAlive) {
        setKeepAlive(res.keepAlive);
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [transportMode, passcodeLocked, configLoadedFromServer, keepAlive.enabled]);

  useEffect(() => {
    let active = true;
    fetchServerHealth().then(async (health) => {
      if (!active) return;
      if (health.hostname) setServerHostname(health.hostname);
      if (health.lanInterfaces) setLanInterfaces(health.lanInterfaces);
      if (health.passcodeRequired) {
        setPasscodeLocked(true);
        return;
      }
      await hydrateFromServer();
    });
    return () => {
      active = false;
    };
  }, [hydrateFromServer]);

  // Local mirror for quick startup
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DEVICES_KEY, JSON.stringify(devices));
    } catch {
      // Ignore quota issues
    }
  }, [devices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MACROS_KEY, JSON.stringify(macros));
    } catch {
      // Ignore quota issues
    }
  }, [macros]);

  useEffect(() => {
    try {
      const prefs: StoredPrefs = {
        activeDeviceId,
        transportMode,
        keyboardEnabled,
        soundEnabled,
      };
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota issues
    }
  }, [activeDeviceId, transportMode, keyboardEnabled, soundEnabled]);

  // Persist device slots & macros back to the relay server whenever modified by the user
  const deviceConfigSignature = useMemo(
    () =>
      JSON.stringify({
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
      }),
    [activeDeviceId, devices, macros]
  );

  useEffect(() => {
    if (!configLoadedFromServer || passcodeLocked || !userModifiedConfigRef.current) return;
    setConfigSynced(false);
    const timer = window.setTimeout(() => {
      saveServerConfig(devices, macros, activeDeviceId).then((res) => {
        if (res.unauthorized) {
          setPasscodeLocked(true);
          return;
        }
        setConfigSynced(res.ok);
      });
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceConfigSignature, configLoadedFromServer, passcodeLocked]);

  const activeDevice = useMemo(
    () => devices.find((d) => d.id === activeDeviceId) || devices[0],
    [devices, activeDeviceId]
  );

  const targetDevices = useMemo(() => {
    if (targetScope === 'all') return devices;
    if (targetScope === 'group') {
      const selected = devices.filter((d) => groupIds.includes(d.id));
      return selected.length > 0 ? selected : [activeDevice];
    }
    return [activeDevice];
  }, [targetScope, devices, groupIds, activeDevice]);

  const pinnedChannels = useMemo(() => {
    if (activeDevice.installedApps.length > 0) {
      return activeDevice.installedApps.slice(0, 12);
    }
    return DEFAULT_CHANNELS.filter((c) => c.pinned);
  }, [activeDevice.installedApps]);

  const applyLocalStateEffect = useCallback(
    (targetIds: string[], effect: { key?: RokuKey; launchChannel?: RokuChannel }) => {
      setDevices((prev) =>
        prev.map((d) => {
          if (!targetIds.includes(d.id)) return d;
          const next = { ...d };
          if (effect.launchChannel) {
            next.powerState = 'PowerOn';
            next.activeApp = effect.launchChannel.name;
            next.activeAppId = effect.launchChannel.id;
            next.playbackState = 'play';
          }
          if (effect.key) {
            switch (effect.key) {
              case 'Power':
                next.powerState = d.powerState === 'PowerOn' ? 'DisplayOff' : 'PowerOn';
                break;
              case 'PowerOn':
                next.powerState = 'PowerOn';
                break;
              case 'PowerOff':
                next.powerState = 'DisplayOff';
                next.playbackState = 'none';
                break;
              case 'Home':
                next.powerState = 'PowerOn';
                next.activeApp = 'Home Screen';
                next.playbackState = 'none';
                break;
              case 'Play':
                next.playbackState = d.playbackState === 'play' ? 'pause' : 'play';
                break;
              case 'VolumeUp':
                next.volumeLevel = Math.min(100, d.volumeLevel + 4);
                next.muted = false;
                break;
              case 'VolumeDown':
                next.volumeLevel = Math.max(0, d.volumeLevel - 4);
                break;
              case 'VolumeMute':
                next.muted = !d.muted;
                break;
              case 'FindRemote':
                next.findRemoteActive = true;
                break;
              default:
                break;
            }
          }
          return next;
        })
      );

      if (effect.key === 'FindRemote') {
        window.setTimeout(() => {
          setDevices((prev) =>
            prev.map((d) => (targetIds.includes(d.id) ? { ...d, findRemoteActive: false } : d))
          );
        }, 4000);
      }
    },
    []
  );

  const flashKey = useCallback((key: RokuKey) => {
    setActiveKey(key);
    if (keyFlashTimer.current) {
      window.clearTimeout(keyFlashTimer.current);
    }
    keyFlashTimer.current = window.setTimeout(() => {
      setActiveKey(null);
    }, 140);
  }, []);

  const executeKeyOnDevices = useCallback(
    async (targets: RokuDevice[], key: RokuKey, label?: string) => {
      const displayLabel = label || key;
      if (soundEnabled) playTactileClick(key === 'Select' || key === 'FindRemote');
      flashKey(key);

      const validTargets = targets.filter((d) => isPrivateLanIp(d.ip));
      if (validTargets.length === 0) {
        setFeedback({
          id: Date.now(),
          label: displayLabel,
          targets: [],
          status: 'error',
          detail: 'Invalid LAN IP',
          timestamp: Date.now(),
        });
        return;
      }

      const ips = validTargets.map((d) => d.ip);
      const outcome = await sendKeyCommand(ips, key, transportMode);
      if (outcome.unauthorized) {
        setPasscodeLocked(true);
        return;
      }

      if (outcome.ok) {
        applyLocalStateEffect(
          validTargets.map((d) => d.id),
          { key }
        );
      }

      if (transportMode === 'relay') {
        const respondedOverHttp = (outcome.statusCode || 0) > 0;
        setDevices((prev) =>
          prev.map((d) =>
            ips.includes(d.ip)
              ? {
                  ...d,
                  reachable: outcome.ok || respondedOverHttp ? true : false,
                  lastError: outcome.ok ? undefined : outcome.error,
                }
              : d
          )
        );
      }

      setFeedback({
        id: Date.now(),
        label: displayLabel,
        targets: validTargets.map((d) => d.room),
        status: !outcome.ok ? 'error' : outcome.mode === 'practice' ? 'simulated' : 'ok',
        detail: !outcome.ok
          ? outcome.error || 'No response from Roku'
          : outcome.mode === 'practice'
          ? `Simulated (${validTargets.length})`
          : `${outcome.succeededCount}/${validTargets.length} OK · ${outcome.avgMs}ms`,
        timestamp: Date.now(),
      });
    },
    [soundEnabled, flashKey, transportMode, applyLocalStateEffect]
  );

  const handlePressKey = useCallback(
    (key: RokuKey, label?: string) => {
      executeKeyOnDevices(targetDevices, key, label);
    },
    [executeKeyOnDevices, targetDevices]
  );

  const handleSendText = useCallback(
    async (text: string, submit: boolean) => {
      if (soundEnabled) playTactileClick(false);
      setSendingText(true);
      try {
        const ips = targetDevices.map((d) => d.ip).filter(isPrivateLanIp);
        const outcome = await sendTextCommand(ips, text, submit, transportMode);
        if (outcome.unauthorized) {
          setPasscodeLocked(true);
          return;
        }
        setFeedback({
          id: Date.now(),
          label: `Typed "${text.slice(0, 18)}${text.length > 18 ? '…' : ''}"`,
          targets: targetDevices.map((d) => d.room),
          status: !outcome.ok ? 'error' : outcome.mode === 'practice' ? 'simulated' : 'ok',
          detail: !outcome.ok
            ? outcome.error || 'Failed'
            : outcome.mode === 'practice'
            ? 'Simulated'
            : `${outcome.succeededCount}/${ips.length} OK · ${outcome.avgMs}ms`,
          timestamp: Date.now(),
        });
      } finally {
        setSendingText(false);
      }
    },
    [soundEnabled, targetDevices, transportMode]
  );

  const handleLaunchChannelOnDevices = useCallback(
    async (targets: RokuDevice[], channel: RokuChannel) => {
      if (soundEnabled) playTactileClick(true);
      const validTargets = targets.filter((d) => isPrivateLanIp(d.ip));
      const ips = validTargets.map((d) => d.ip);
      const outcome = await sendLaunchCommand(ips, channel.id, transportMode);
      if (outcome.unauthorized) {
        setPasscodeLocked(true);
        return;
      }

      if (outcome.ok) {
        applyLocalStateEffect(
          validTargets.map((d) => d.id),
          { launchChannel: channel }
        );
      }

      setFeedback({
        id: Date.now(),
        label: `Launch ${channel.name}`,
        targets: validTargets.map((d) => d.room),
        status: !outcome.ok ? 'error' : outcome.mode === 'practice' ? 'simulated' : 'ok',
        detail: !outcome.ok
          ? outcome.error || 'Unreachable'
          : outcome.mode === 'practice'
          ? `Simulated (${validTargets.length})`
          : `${outcome.succeededCount}/${validTargets.length} OK · ${outcome.avgMs}ms`,
        timestamp: Date.now(),
      });
    },
    [soundEnabled, transportMode, applyLocalStateEffect]
  );

  const handleRunMacro = useCallback(
    async (macro: RokuMacro) => {
      if (soundEnabled) playTactileClick(true);
      setRunningMacroId(macro.id);
      try {
        const targets = macro.targetAll ? devices : targetDevices;
        const validTargets = targets.filter((d) => isPrivateLanIp(d.ip));
        const ips = validTargets.map((d) => d.ip);
        const outcome = await runMacroCommand(ips, macro.steps, transportMode);
        if (outcome.unauthorized) {
          setPasscodeLocked(true);
          return;
        }

        if (outcome.ok) {
          for (const step of macro.steps) {
            if (step.type === 'key') {
              applyLocalStateEffect(
                validTargets.map((d) => d.id),
                { key: step.value as RokuKey }
              );
            } else if (step.type === 'launch') {
              const found = DEFAULT_CHANNELS.find((c) => c.id === step.value);
              if (found) {
                applyLocalStateEffect(
                  validTargets.map((d) => d.id),
                  { launchChannel: found }
                );
              }
            }
          }
        }

        setFeedback({
          id: Date.now(),
          label: `Macro: ${macro.name}`,
          targets: validTargets.map((d) => d.room),
          status: !outcome.ok ? 'error' : outcome.mode === 'practice' ? 'simulated' : 'ok',
          detail: !outcome.ok
            ? outcome.error || 'Unreachable'
            : outcome.mode === 'practice'
            ? `Simulated (${validTargets.length})`
            : `${outcome.succeededCount}/${validTargets.length} OK`,
          timestamp: Date.now(),
        });
      } finally {
        setRunningMacroId(null);
      }
    },
    [soundEnabled, devices, targetDevices, transportMode, applyLocalStateEffect]
  );

  const handleProbeDevice = useCallback(async (device: RokuDevice) => {
    if (!isPrivateLanIp(device.ip)) return;
    setProbingId(device.id);
    try {
      const status = await probeDeviceStatus(device.ip);
      setDevices((prev) =>
        prev.map((d) => {
          if (d.id !== device.id) return d;
          if (!status.reachable) {
            return {
              ...d,
              reachable: false,
              lastCheckedAt: Date.now(),
              lastError: status.error || 'Device unreachable from server',
            };
          }
          const powerRaw = status.deviceInfo?.powerMode;
          const powerState: RokuDevice['powerState'] =
            powerRaw === 'PowerOn'
              ? 'PowerOn'
              : powerRaw === 'DisplayOff'
              ? 'DisplayOff'
              : powerRaw === 'Standby'
              ? 'Standby'
              : 'PowerOn';
          return {
            ...d,
            reachable: true,
            lastCheckedAt: Date.now(),
            lastError: undefined,
            model: status.deviceInfo?.modelName || d.model,
            softwareVersion: status.deviceInfo?.softwareVersion || d.softwareVersion,
            powerState,
            activeApp: status.activeApp?.name || d.activeApp,
            activeAppId: status.activeApp?.id,
            playbackState:
              status.mediaPlayer?.state === 'play'
                ? 'play'
                : status.mediaPlayer?.state === 'pause'
                ? 'pause'
                : 'none',
          };
        })
      );
    } finally {
      setProbingId(null);
    }
  }, []);

  const handleProbeAll = useCallback(async () => {
    for (const d of devices) {
      await handleProbeDevice(d);
    }
  }, [devices, handleProbeDevice]);

  const handleSyncApps = useCallback(async () => {
    if (transportMode !== 'relay' || !isPrivateLanIp(activeDevice.ip)) return;
    setSyncingApps(true);
    try {
      const apps = await fetchDeviceApps(activeDevice.ip);
      setDevices((prev) =>
        prev.map((d) => (d.id === activeDevice.id ? { ...d, installedApps: apps, reachable: true } : d))
      );
      setFeedback({
        id: Date.now(),
        label: `Synced ${apps.length} channels`,
        targets: [activeDevice.room],
        status: 'ok',
        detail: `${apps.length} installed`,
        timestamp: Date.now(),
      });
    } catch (err) {
      setFeedback({
        id: Date.now(),
        label: 'Channel sync failed',
        targets: [activeDevice.room],
        status: 'error',
        detail: err instanceof Error ? err.message : 'Unreachable',
        timestamp: Date.now(),
      });
    } finally {
      setSyncingApps(false);
    }
  }, [transportMode, activeDevice]);

  const handleRunSsdpDiscovery = useCallback(async () => {
    setDiscovering(true);
    setDiscoveryMessage(null);
    try {
      const res = await discoverLanRokus();
      setLanInterfaces(res.lanInterfaces || []);
      setDiscovered(res.devices || []);
      if (res.savedConfig?.devices && res.savedConfig.devices.length === 4) {
        setDevices((prev) =>
          res.savedConfig!.devices!.map((srv, idx) => {
            const existing = prev[idx] || DEFAULT_DEVICES[idx];
            return {
              ...existing,
              id: srv.id,
              slot: srv.slot,
              name: srv.name,
              room: srv.room,
              ip: srv.ip,
              model: srv.model,
              softwareVersion: srv.softwareVersion || existing.softwareVersion,
            };
          })
        );
        setConfigSynced(true);
      }
      if (res.devices.length === 0) {
        setDiscoveryMessage(
          'No Roku devices replied to SSDP on this server’s LAN interfaces. Try the /24 subnet scanner below using your Roku subnet (e.g. 192.168.1).'
        );
      } else {
        setDiscoveryMessage(
          `Found and saved ${res.devices.length} Roku device${res.devices.length === 1 ? '' : 's'} on the server LAN.`
        );
      }
    } catch (err) {
      setDiscoveryMessage(err instanceof Error ? err.message : 'LAN discovery failed.');
    } finally {
      setDiscovering(false);
    }
  }, []);

  const handleRunSubnetScan = useCallback(async (subnet: string) => {
    setScanningSubnet(true);
    setDiscoveryMessage(null);
    try {
      const res = await scanLanSubnet(subnet);
      setDiscovered(res.devices || []);
      if (res.savedConfig?.devices && res.savedConfig.devices.length === 4) {
        setDevices((prev) =>
          res.savedConfig!.devices!.map((srv, idx) => {
            const existing = prev[idx] || DEFAULT_DEVICES[idx];
            return {
              ...existing,
              id: srv.id,
              slot: srv.slot,
              name: srv.name,
              room: srv.room,
              ip: srv.ip,
              model: srv.model,
              softwareVersion: srv.softwareVersion || existing.softwareVersion,
            };
          })
        );
        setConfigSynced(true);
      }
      if (res.devices.length === 0) {
        setDiscoveryMessage(
          `Scanned ${res.subnet}.1–.254 on port 8060 from the server with no Roku replies. Verify the subnet prefix and Roku "Control by mobile apps" setting.`
        );
      } else {
        setDiscoveryMessage(`Found and saved ${res.devices.length} Roku device(s) on ${res.subnet}.0/24.`);
      }
    } catch (err) {
      setDiscoveryMessage(err instanceof Error ? err.message : 'Subnet scan failed.');
    } finally {
      setScanningSubnet(false);
    }
  }, []);

  const handleAssignDiscovered = useCallback((found: DiscoveredRoku, slot: 1 | 2 | 3 | 4) => {
    userModifiedConfigRef.current = true;
    setDevices((prev) =>
      prev.map((d) =>
        d.slot === slot
          ? {
              ...d,
              ip: found.ip,
              name: found.name || d.name,
              room: (found.name || d.room).slice(0, 20),
              model: found.modelName || d.model,
              softwareVersion: found.softwareVersion || d.softwareVersion,
              reachable: true,
              lastError: undefined,
            }
          : d
      )
    );
    setDiscoveryMessage(`Assigned ${found.name} (${found.ip}) to Slot 0${slot} and saved to server.`);
  }, []);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);
    setRelayPasscode(passcodeInput);
    const ok = await hydrateFromServer();
    if (!ok) {
      setRelayPasscode('');
      setPasscodeError('Incorrect relay passcode.');
    } else {
      setPasscodeInput('');
    }
  };

  const handleUpdateKeepAlive = useCallback(
    async (patch: {
      enabled?: boolean;
      intervalMinutes?: 1 | 5 | 10 | 15;
      key?: KeepAliveKey;
      pulseNow?: boolean;
    }) => {
      if (soundEnabled) playTactileClick(Boolean(patch.enabled || patch.pulseNow));
      setUpdatingKeepAlive(true);
      try {
        const ips = devices.map((d) => d.ip).filter(isPrivateLanIp);
        const res = await updateKeepAliveState(
          { ...patch, ips },
          transportMode,
          keepAlive
        );
        if (res.unauthorized) {
          setPasscodeLocked(true);
          return;
        }
        setKeepAlive(res.keepAlive);
        if (!res.ok) {
          setFeedback({
            id: Date.now(),
            label: 'Keep Alive',
            targets: devices.map((d) => d.room),
            status: 'error',
            detail: res.error || 'Keep Alive update failed',
            timestamp: Date.now(),
          });
          return;
        }
        if (patch.pulseNow || typeof patch.enabled === 'boolean') {
          const isPulse = Boolean(patch.pulseNow);
          setFeedback({
            id: Date.now(),
            label: isPulse
              ? 'Keep Alive Pulse'
              : res.keepAlive.enabled
              ? 'Keep Alive On'
              : 'Keep Alive Off',
            targets: devices.map((d) => d.room),
            status: transportMode === 'practice' ? 'simulated' : 'ok',
            detail:
              res.keepAlive.lastPulseSummary ||
              (res.keepAlive.enabled
                ? `Every ${res.keepAlive.intervalMinutes}m (${res.keepAlive.key})`
                : 'Disabled'),
            timestamp: Date.now(),
          });
        }
      } finally {
        setUpdatingKeepAlive(false);
      }
    },
    [soundEnabled, devices, transportMode, keepAlive]
  );

  // Desktop keyboard shortcuts when Remote view is open and focus is not inside a text field
  useEffect(() => {
    if (!keyboardEnabled || activeView !== 'remote' || passcodeLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const map: Record<string, { key: RokuKey; label: string }> = {
        ArrowUp: { key: 'Up', label: 'Up' },
        ArrowDown: { key: 'Down', label: 'Down' },
        ArrowLeft: { key: 'Left', label: 'Left' },
        ArrowRight: { key: 'Right', label: 'Right' },
        Enter: { key: 'Select', label: 'OK / Select' },
        Escape: { key: 'Back', label: 'Back' },
        Backspace: { key: 'Back', label: 'Back' },
        ' ': { key: 'Play', label: 'Play / Pause' },
        h: { key: 'Home', label: 'Home' },
        H: { key: 'Home', label: 'Home' },
        m: { key: 'VolumeMute', label: 'Mute' },
        M: { key: 'VolumeMute', label: 'Mute' },
        '+': { key: 'VolumeUp', label: 'Volume Up' },
        '=': { key: 'VolumeUp', label: 'Volume Up' },
        '-': { key: 'VolumeDown', label: 'Volume Down' },
        '*': { key: 'Info', label: 'Options (*)' },
        r: { key: 'InstantReplay', label: 'Instant Replay' },
        R: { key: 'InstantReplay', label: 'Instant Replay' },
      };

      if (['1', '2', '3', '4'].includes(e.key)) {
        const slotIndex = Number(e.key) - 1;
        if (devices[slotIndex]) {
          e.preventDefault();
          userModifiedConfigRef.current = true;
          setTargetScope('single');
          setActiveDeviceId(devices[slotIndex].id);
          if (soundEnabled) playTactileClick(false);
        }
        return;
      }

      const mapped = map[e.key];
      if (mapped) {
        e.preventDefault();
        handlePressKey(mapped.key, mapped.label);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardEnabled, activeView, passcodeLocked, devices, soundEnabled, handlePressKey]);

  const handleOpenDiscover = () => {
    setActiveView('setup');
    handleRunSsdpDiscovery();
  };

  if (passcodeLocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0E0F12] px-4 text-[#F1F3F5]">
        <form
          onSubmit={handleUnlockSubmit}
          className="w-full max-w-sm rounded-2xl border border-white/[0.09] bg-[#13151B] p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-violet-400" />
            <h1 className="font-display text-lg font-semibold text-white">RokuDeck Relay</h1>
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            Enter the server passcode configured in <span className="font-mono text-zinc-200">ROKUDECK_PASSCODE</span> to relay commands to your 4 Roku Ultras.
          </p>
          <input
            type="password"
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="Relay passcode"
            autoFocus
            className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B0D11] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />
          {passcodeError && <p className="text-xs text-amber-400">{passcodeError}</p>}
          <button
            type="submit"
            disabled={!passcodeInput.trim()}
            className="hw-key-accent h-11 w-full rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-45"
          >
            Unlock Relay
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0E0F12] text-[#F1F3F5] pb-20 md:pb-10">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenDiscover={handleOpenDiscover}
        discovering={discovering}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeView === 'remote' && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[296px_minmax(320px,1fr)_348px] lg:items-start">
            <DeviceSidebar
              devices={devices}
              activeDeviceId={activeDevice.id}
              targetScope={targetScope}
              groupIds={groupIds}
              transportMode={transportMode}
              probingId={probingId}
              keepAlive={keepAlive}
              updatingKeepAlive={updatingKeepAlive}
              onSelectDevice={(id) => {
                userModifiedConfigRef.current = true;
                setActiveDeviceId(id);
                if (targetScope === 'all') setTargetScope('single');
              }}
              onSetScope={setTargetScope}
              onToggleGroupMember={(id) => {
                setGroupIds((prev) =>
                  prev.includes(id)
                    ? prev.length > 1
                      ? prev.filter((item) => item !== id)
                      : prev
                    : [...prev, id]
                );
              }}
              onProbeDevice={handleProbeDevice}
              onQuickBroadcastAll={(key, label) => executeKeyOnDevices(devices, key, label)}
              onToggleKeepAlive={() => handleUpdateKeepAlive({ enabled: !keepAlive.enabled })}
              onPulseKeepAliveNow={() => handleUpdateKeepAlive({ pulseNow: true })}
            />

            <RemoteHandset
              targetDevices={targetDevices}
              activeKey={activeKey}
              feedback={feedback}
              transportMode={transportMode}
              keyboardEnabled={keyboardEnabled}
              onPressKey={handlePressKey}
              onSwitchToPractice={() => {
                setTransportMode('practice');
                setFeedback({
                  id: Date.now(),
                  label: 'Practice Mode active',
                  targets: targetDevices.map((d) => d.room),
                  status: 'simulated',
                  detail: 'Simulated',
                  timestamp: Date.now(),
                });
              }}
            />

            <CompanionPanel
              pinnedChannels={pinnedChannels}
              macros={macros}
              activeDeviceIp={activeDevice.ip}
              transportMode={transportMode}
              keyboardEnabled={keyboardEnabled}
              soundEnabled={soundEnabled}
              sendingText={sendingText}
              runningMacroId={runningMacroId}
              onToggleKeyboard={() => setKeyboardEnabled((v) => !v)}
              onToggleSound={() => setSoundEnabled((v) => !v)}
              onChangeTransport={setTransportMode}
              onSendText={handleSendText}
              onPressKey={handlePressKey}
              onLaunchChannel={(channel) => handleLaunchChannelOnDevices(targetDevices, channel)}
              onRunMacro={handleRunMacro}
              onAddMacro={(macro) => {
                userModifiedConfigRef.current = true;
                setMacros((prev) => [...prev, macro]);
              }}
              onDeleteMacro={(id) => {
                userModifiedConfigRef.current = true;
                setMacros((prev) => prev.filter((m) => m.id !== id));
              }}
              onOpenAllChannels={() => setActiveView('channels')}
            />
          </div>
        )}

        {activeView === 'quad' && (
          <QuadDeckView
            devices={devices}
            channels={DEFAULT_CHANNELS}
            transportMode={transportMode}
            keepAlive={keepAlive}
            updatingKeepAlive={updatingKeepAlive}
            onToggleKeepAlive={() => handleUpdateKeepAlive({ enabled: !keepAlive.enabled })}
            onPressDeviceKey={(device, key, label) => executeKeyOnDevices([device], key, label)}
            onLaunchDeviceChannel={(device, channel) =>
              handleLaunchChannelOnDevices([device], channel)
            }
            onFocusInRemote={(deviceId) => {
              userModifiedConfigRef.current = true;
              setActiveDeviceId(deviceId);
              setTargetScope('single');
              setActiveView('remote');
            }}
            onBroadcastAll={(key, label) => executeKeyOnDevices(devices, key, label)}
          />
        )}

        {activeView === 'channels' && (
          <ChannelsView
            activeDevice={activeDevice}
            allDevices={devices}
            channels={DEFAULT_CHANNELS}
            transportMode={transportMode}
            syncingApps={syncingApps}
            onSyncApps={handleSyncApps}
            onLaunchOnActive={(channel) => handleLaunchChannelOnDevices([activeDevice], channel)}
            onLaunchOnAll={(channel) => handleLaunchChannelOnDevices(devices, channel)}
          />
        )}

        {activeView === 'setup' && (
          <SetupView
            devices={devices}
            transportMode={transportMode}
            serverHostname={serverHostname}
            configSynced={configSynced}
            lanInterfaces={lanInterfaces}
            discovered={discovered}
            discovering={discovering}
            scanningSubnet={scanningSubnet}
            probingId={probingId}
            discoveryMessage={discoveryMessage}
            keepAlive={keepAlive}
            updatingKeepAlive={updatingKeepAlive}
            onChangeTransport={setTransportMode}
            onUpdateDevice={(id, patch) => {
              userModifiedConfigRef.current = true;
              setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
            }}
            onProbeDevice={handleProbeDevice}
            onProbeAll={handleProbeAll}
            onRunSsdpDiscovery={handleRunSsdpDiscovery}
            onRunSubnetScan={handleRunSubnetScan}
            onAssignDiscovered={handleAssignDiscovered}
            onUpdateKeepAlive={handleUpdateKeepAlive}
            onResetDefaults={() => {
              userModifiedConfigRef.current = true;
              setDevices(DEFAULT_DEVICES);
              setMacros(DEFAULT_MACROS);
              setDiscoveryMessage('Restored default 4 Roku Ultra slots and macros.');
            }}
          />
        )}
      </main>
    </div>
  );
}
