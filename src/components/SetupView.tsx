import { useState } from 'react';
import { Activity, Check, Radio, RefreshCw, Search, Wifi } from 'lucide-react';
import { isPrivateLanIp } from '../lib/roku';
import type {
  DiscoveredRoku,
  KeepAliveKey,
  KeepAliveState,
  LanInterfaceInfo,
  RokuDevice,
  TransportMode,
} from '../types/roku';

interface SetupViewProps {
  devices: RokuDevice[];
  transportMode: TransportMode;
  serverHostname?: string;
  configSynced: boolean;
  lanInterfaces: LanInterfaceInfo[];
  discovered: DiscoveredRoku[];
  discovering: boolean;
  scanningSubnet: boolean;
  probingId: string | null;
  discoveryMessage: string | null;
  keepAlive: KeepAliveState;
  updatingKeepAlive: boolean;
  onChangeTransport: (mode: TransportMode) => void;
  onUpdateDevice: (id: string, patch: Partial<RokuDevice>) => void;
  onProbeDevice: (device: RokuDevice) => void;
  onProbeAll: () => void;
  onRunSsdpDiscovery: () => void;
  onRunSubnetScan: (subnet: string) => void;
  onAssignDiscovered: (discovered: DiscoveredRoku, slot: 1 | 2 | 3 | 4) => void;
  onUpdateKeepAlive: (patch: {
    enabled?: boolean;
    intervalMinutes?: 1 | 5 | 10 | 15;
    key?: KeepAliveKey;
    pulseNow?: boolean;
  }) => void;
  onResetDefaults: () => void;
}

export function SetupView({
  devices,
  transportMode,
  serverHostname,
  configSynced,
  lanInterfaces,
  discovered,
  discovering,
  scanningSubnet,
  probingId,
  discoveryMessage,
  keepAlive,
  updatingKeepAlive,
  onChangeTransport,
  onUpdateDevice,
  onProbeDevice,
  onProbeAll,
  onRunSsdpDiscovery,
  onRunSubnetScan,
  onAssignDiscovered,
  onUpdateKeepAlive,
  onResetDefaults,
}: SetupViewProps) {
  const defaultSubnet = lanInterfaces[0]?.subnetPrefix || '192.168.1';
  const [subnetInput, setSubnetInput] = useState(defaultSubnet);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Server Relay & LAN Setup
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            All commands relay through this server to your 4 Roku Ultras on its local LAN—your browser can connect from anywhere.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onProbeAll}
            disabled={transportMode !== 'relay'}
            className="hw-key inline-flex h-10 items-center gap-2 rounded-lg border border-white/[0.08] px-4 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Test All 4</span>
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="h-10 rounded-lg border border-white/[0.08] px-3.5 text-xs font-medium text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200 whitespace-nowrap cursor-pointer"
          >
            Reset Slots
          </button>
        </div>
      </div>

      {/* Transport Mode Selection */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-white">Relay Architecture</h2>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-zinc-400">
            {serverHostname && <span>Host: {serverHostname}</span>}
            {lanInterfaces.length > 0 && (
              <>
                {serverHostname && <span aria-hidden="true">·</span>}
                <span>LAN: {lanInterfaces.map((i) => `${i.name} (${i.address})`).join(', ')}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className={configSynced ? 'text-emerald-400' : 'text-zinc-500'}>
              {configSynced ? 'Saved on server' : 'Syncing…'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(
            [
              {
                id: 'relay',
                title: 'Server Relay (Default)',
                subtitle: 'Browser → This Server → Roku Ultra LAN (Port 8060)',
                detail:
                  'Your browser never talks directly to the Rokus, so you can control all 4 units remotely over VPN, Tailscale, or port-forward while the server handles LAN ECP traffic, SSDP discovery, and shared device config.',
              },
              {
                id: 'practice',
                title: 'Practice Mode',
                subtitle: 'Simulated 4-Roku sandbox',
                detail:
                  'Simulates four responsive Roku Ultra units locally in your browser so you can test the remote layout, macros, keyboard entry, and quad-deck controls without sending LAN traffic.',
              },
            ] as const
          ).map((mode) => {
            const active = transportMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangeTransport(mode.id)}
                className={`flex flex-col rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-violet-500/60 bg-[#181B23]'
                    : 'border-white/[0.08] bg-[#13151B] hover:border-white/[0.15]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-white">{mode.title}</span>
                  {active && <Check className="h-4 w-4 text-violet-400 shrink-0" />}
                </div>
                <span className="mt-1 text-xs font-medium text-zinc-300">{mode.subtitle}</span>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{mode.detail}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Roku Ultra Slot Configuration */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-white">Configured Roku Ultra Slots</h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {devices.map((device) => {
            const ipValid = isPrivateLanIp(device.ip);
            return (
              <div
                key={device.id}
                className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      Slot 0{device.slot}
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">
                      ·
                    </span>
                    <span className="text-xs text-zinc-400">{device.model}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onProbeDevice(device)}
                    disabled={!ipValid || transportMode !== 'relay' || probingId === device.id}
                    className="hw-key inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer disabled:opacity-45"
                  >
                    <Wifi className="h-3.5 w-3.5 text-violet-400" />
                    <span>{probingId === device.id ? 'Testing…' : 'Test IP'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                      Device Name
                    </span>
                    <input
                      type="text"
                      value={device.name}
                      maxLength={36}
                      onChange={(e) => onUpdateDevice(device.id, { name: e.target.value })}
                      className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3 text-sm text-white"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-zinc-400">
                      Short Room Label
                    </span>
                    <input
                      type="text"
                      value={device.room}
                      maxLength={20}
                      onChange={(e) => onUpdateDevice(device.id, { room: e.target.value })}
                      className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3 text-sm text-white"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-400">
                        LAN IPv4 Address (Port 8060)
                      </span>
                      {!ipValid ? (
                        <span className="text-xs text-amber-400">
                          Use a private LAN IP (192.168.x.x, 10.x.x.x, or 172.16–31.x.x)
                        </span>
                      ) : device.lastError ? (
                        <span className="truncate max-w-[240px] text-xs text-amber-400">
                          {device.lastError}
                        </span>
                      ) : device.reachable === true ? (
                        <span className="text-xs text-emerald-400">
                          Verified · Roku OS {device.softwareVersion}
                        </span>
                      ) : null}
                    </div>
                    <input
                      type="text"
                      value={device.ip}
                      onChange={(e) =>
                        onUpdateDevice(device.id, {
                          ip: e.target.value.trim(),
                          reachable: null,
                          lastError: undefined,
                        })
                      }
                      placeholder="192.168.1.101"
                      className={`h-10 w-full rounded-xl border bg-[#0B0D11] px-3 font-mono text-sm tabular-nums text-white ${
                        ipValid ? 'border-white/[0.09]' : 'border-amber-500/60'
                      }`}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Auto-Discovery & Subnet Scanner */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Automatic LAN Discovery
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Send an SSDP multicast broadcast (<span className="font-mono">239.255.255.250:1900</span>) or scan a local <span className="font-mono">/24</span> subnet on port <span className="font-mono">8060</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={onRunSsdpDiscovery}
            disabled={discovering}
            className="hw-key-accent inline-flex h-10 items-center gap-2 self-start rounded-lg px-4 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-50 md:self-auto"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{discovering ? 'Listening for SSDP…' : 'Run SSDP Discovery'}</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRunSubnetScan(subnetInput);
          }}
          className="flex flex-col gap-2.5 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center"
        >
          <label className="text-xs font-medium text-zinc-400 whitespace-nowrap">
            Subnet Prefix (/24):
          </label>
          <input
            type="text"
            value={subnetInput}
            onChange={(e) => setSubnetInput(e.target.value)}
            placeholder="192.168.1"
            className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3 font-mono text-sm tabular-nums text-white sm:w-48"
          />
          <button
            type="submit"
            disabled={scanningSubnet}
            className="hw-key inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.08] px-4 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            <span>{scanningSubnet ? 'Scanning 254 Hosts…' : 'Scan Subnet (.1–.254)'}</span>
          </button>
        </form>

        {discoveryMessage && (
          <p className="text-xs text-zinc-300">{discoveryMessage}</p>
        )}

        {discovered.length > 0 && (
          <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] pt-2">
            {discovered.map((found) => (
              <div
                key={found.ip}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-display text-sm font-semibold text-white">{found.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                    <span className="font-mono tabular-nums text-zinc-200">{found.ip}</span>
                    <span aria-hidden="true">·</span>
                    <span>{found.modelName}</span>
                    {found.softwareVersion && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">OS {found.softwareVersion}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {([1, 2, 3, 4] as const).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onAssignDiscovered(found, slot)}
                      className="hw-key h-8 rounded-lg border border-white/[0.08] px-2.5 font-mono text-xs text-zinc-200 whitespace-nowrap cursor-pointer"
                    >
                      Slot {slot}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Multiviewer Keep Alive Configuration */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Multiviewer Keep Alive
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Runs automatically on the server in the background—even when your browser is closed—so all 4 Roku Ultras stay awake in your multiviewer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateKeepAlive({ enabled: !keepAlive.enabled })}
              disabled={updatingKeepAlive}
              aria-pressed={keepAlive.enabled}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-55 ${
                keepAlive.enabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'hw-key border-white/[0.08] text-zinc-100'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>{keepAlive.enabled ? 'Keep Alive: Enabled' : 'Enable Keep Alive'}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateKeepAlive({ pulseNow: true })}
              disabled={updatingKeepAlive}
              className="hw-key h-10 rounded-lg border border-white/[0.08] px-4 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer disabled:opacity-55"
            >
              Pulse Now
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Wake Pulse Interval
            </span>
            <select
              value={keepAlive.intervalMinutes}
              onChange={(e) =>
                onUpdateKeepAlive({
                  intervalMinutes: Number(e.target.value) as 1 | 5 | 10 | 15,
                })
              }
              className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3 text-sm text-white"
            >
              <option value={1}>Every 1 minute</option>
              <option value={5}>Every 5 minutes (Recommended)</option>
              <option value={10}>Every 10 minutes</option>
              <option value={15}>Every 15 minutes</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              ECP Keep-Alive Signal
            </span>
            <select
              value={keepAlive.key}
              onChange={(e) =>
                onUpdateKeepAlive({ key: e.target.value as KeepAliveKey })
              }
              className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3 text-sm text-white"
            >
              <option value="Backspace">PowerOn + Backspace (Silent timer reset)</option>
              <option value="PowerOn">PowerOn only (Wake display)</option>
              <option value="InstantReplay">PowerOn + InstantReplay</option>
              <option value="Info">PowerOn + Info (*)</option>
            </select>
          </label>
        </div>

        {keepAlive.lastPulseAt && (
          <p className="font-mono text-xs text-zinc-400">
            Last pulse at {new Date(keepAlive.lastPulseAt).toLocaleTimeString()} ·{' '}
            <span className="text-zinc-200">{keepAlive.lastPulseSummary || 'Completed'}</span>
          </p>
        )}
      </section>

      {/* Practical Roku Ultra LAN Requirements */}
      <section className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-6 md:grid-cols-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-white">
            1. Enable Roku Network Control
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            On each Roku Ultra, open <span className="text-zinc-200">Settings → System → Advanced system settings → Control by mobile apps → Network access</span> and set it to <span className="text-zinc-200">Enabled</span> (or Permissive on Roku OS 14+).
          </p>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white">
            2. Reserve Static LAN IPs
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Find each device IP under <span className="text-zinc-200">Settings → Network → About</span>. Assigning DHCP reservations in your router keeps all 4 slots locked to the same addresses permanently.
          </p>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white">
            3. Run on Your Home LAN
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Because Roku ECP uses local port <span className="font-mono text-zinc-200">8060</span>, run this app on any Mac, Windows PC, Linux box, or Raspberry Pi on the same Wi-Fi/Ethernet LAN as your four Roku Ultras.
          </p>
        </div>
      </section>
    </div>
  );
}
