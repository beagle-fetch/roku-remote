import {
  Activity,
  ArrowLeft,
  BellRing,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  Play,
  Power,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { KeepAliveState, RokuChannel, RokuDevice, RokuKey, TransportMode } from '../types/roku';

interface QuadDeckViewProps {
  devices: RokuDevice[];
  channels: RokuChannel[];
  transportMode: TransportMode;
  keepAlive: KeepAliveState;
  updatingKeepAlive: boolean;
  onToggleKeepAlive: () => void;
  onPressDeviceKey: (device: RokuDevice, key: RokuKey, label: string) => void;
  onLaunchDeviceChannel: (device: RokuDevice, channel: RokuChannel) => void;
  onFocusInRemote: (deviceId: string) => void;
  onBroadcastAll: (key: RokuKey, label: string) => void;
}

export function QuadDeckView({
  devices,
  channels,
  transportMode,
  keepAlive,
  updatingKeepAlive,
  onToggleKeepAlive,
  onPressDeviceKey,
  onLaunchDeviceChannel,
  onFocusInRemote,
  onBroadcastAll,
}: QuadDeckViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            All 4 Roku Ultra Deck
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Control each room independently side by side or broadcast a single action to all four units.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleKeepAlive}
            disabled={updatingKeepAlive}
            aria-pressed={keepAlive.enabled}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-55 ${
              keepAlive.enabled
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'hw-key border-white/[0.08] text-zinc-100'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>
              {keepAlive.enabled
                ? `Keep Alive: On (${keepAlive.intervalMinutes}m)`
                : 'Keep Alive: Off'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onBroadcastAll('Play', 'Play / Pause All 4')}
            className="hw-key h-10 rounded-lg border border-white/[0.08] px-3.5 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer"
          >
            Play / Pause All
          </button>
          <button
            type="button"
            onClick={() => onBroadcastAll('VolumeMute', 'Mute All 4')}
            className="hw-key h-10 rounded-lg border border-white/[0.08] px-3.5 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer"
          >
            Mute All
          </button>
          <button
            type="button"
            onClick={() => onBroadcastAll('Home', 'Home All 4')}
            className="hw-key h-10 rounded-lg border border-white/[0.08] px-3.5 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer"
          >
            Home All
          </button>
          <button
            type="button"
            onClick={() => onBroadcastAll('PowerOff', 'Power Off All 4')}
            className="hw-key h-10 rounded-lg border border-white/[0.08] px-3.5 text-xs font-medium text-rose-300 whitespace-nowrap cursor-pointer"
          >
            All Off
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {devices.map((device) => {
          const statusText =
            transportMode === 'practice'
              ? device.powerState === 'PowerOn'
                ? 'Simulated On'
                : 'Simulated Standby'
              : device.reachable === true
              ? 'Online'
              : device.reachable === false
              ? 'Unreachable'
              : 'Ready';

          return (
            <article
              key={device.id}
              className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-5"
            >
              {/* Quadrant Header */}
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      0{device.slot}
                    </span>
                    <h2 className="truncate font-display text-base font-semibold text-white">
                      {device.name}
                    </h2>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                    <span className="font-mono tabular-nums text-zinc-300">{device.ip}</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span>{device.activeApp}</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span
                      className={
                        transportMode === 'practice'
                          ? 'text-violet-300'
                          : device.reachable === true
                          ? 'text-emerald-400'
                          : device.reachable === false
                          ? 'text-amber-400'
                          : 'text-zinc-400'
                      }
                    >
                      {statusText}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onFocusInRemote(device.id)}
                    className="h-9 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.05] hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    Full Remote
                  </button>
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Power', 'Power')}
                    aria-label={`Power toggle ${device.name}`}
                    className="hw-key flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] text-rose-400 cursor-pointer"
                  >
                    <Power className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Compact Dual Control Area */}
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[152px_1fr] sm:items-center">
                {/* Mini D-Pad */}
                <div className="mx-auto grid grid-cols-3 gap-1.5 w-[150px]">
                  <div />
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Up', 'Up')}
                    aria-label={`${device.name} Up`}
                    className="hw-key flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Left', 'Left')}
                    aria-label={`${device.name} Left`}
                    className="hw-key flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Select', 'OK')}
                    aria-label={`${device.name} OK`}
                    className="hw-key-accent flex h-11 w-11 items-center justify-center rounded-lg font-display text-xs font-semibold text-white cursor-pointer"
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Right', 'Right')}
                    aria-label={`${device.name} Right`}
                    className="hw-key flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => onPressDeviceKey(device, 'Down', 'Down')}
                    aria-label={`${device.name} Down`}
                    className="hw-key flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <div />
                </div>

                {/* Action Controls */}
                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'Back', 'Back')}
                      className="hw-key flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'Home', 'Home')}
                      className="hw-key flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer"
                    >
                      <Home className="h-3.5 w-3.5" />
                      <span>Home</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'Play', 'Play / Pause')}
                      className="hw-key flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] text-xs font-medium text-white cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Play</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'VolumeDown', 'Vol -')}
                      aria-label={`${device.name} Volume Down`}
                      className="hw-key flex h-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                    >
                      <Volume1 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'VolumeMute', 'Mute')}
                      aria-label={`${device.name} Mute`}
                      className="hw-key flex h-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                    >
                      <VolumeX className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'VolumeUp', 'Vol +')}
                      aria-label={`${device.name} Volume Up`}
                      className="hw-key flex h-11 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-200 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPressDeviceKey(device, 'FindRemote', 'Find Remote')}
                      aria-label={`Find remote for ${device.name}`}
                      title="Ring physical remote finder"
                      className="hw-key flex h-11 items-center justify-center rounded-lg border border-white/[0.08] text-amber-300 cursor-pointer"
                    >
                      <BellRing className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Quick Channel Launcher for this specific Roku */}
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Launch channel on ${device.name}`}
                      defaultValue=""
                      onChange={(e) => {
                        const selected = channels.find((c) => c.id === e.target.value);
                        if (selected) {
                          onLaunchDeviceChannel(device, selected);
                          e.target.value = '';
                        }
                      }}
                      className="h-10 w-full rounded-lg border border-white/[0.08] bg-[#0B0D11] px-3 text-xs text-zinc-200"
                    >
                      <option value="" disabled>
                        Launch channel on {device.room}…
                      </option>
                      {channels.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
