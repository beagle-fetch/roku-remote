import { Activity, Check, Home, Pause, Power, RefreshCw, VolumeX } from 'lucide-react';
import type { KeepAliveState, RokuDevice, RokuKey, TransportMode } from '../types/roku';

export type TargetScope = 'single' | 'group' | 'all';

interface DeviceSidebarProps {
  devices: RokuDevice[];
  activeDeviceId: string;
  targetScope: TargetScope;
  groupIds: string[];
  transportMode: TransportMode;
  probingId: string | null;
  keepAlive: KeepAliveState;
  updatingKeepAlive: boolean;
  onSelectDevice: (id: string) => void;
  onSetScope: (scope: TargetScope) => void;
  onToggleGroupMember: (id: string) => void;
  onProbeDevice: (device: RokuDevice) => void;
  onQuickBroadcastAll: (key: RokuKey, label: string) => void;
  onToggleKeepAlive: () => void;
  onPulseKeepAliveNow: () => void;
}

export function DeviceSidebar({
  devices,
  activeDeviceId,
  targetScope,
  groupIds,
  transportMode,
  probingId,
  keepAlive,
  updatingKeepAlive,
  onSelectDevice,
  onSetScope,
  onToggleGroupMember,
  onProbeDevice,
  onQuickBroadcastAll,
  onToggleKeepAlive,
  onPulseKeepAliveNow,
}: DeviceSidebarProps) {
  return (
    <aside className="flex flex-col gap-6">
      {/* Scope Switcher */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-zinc-200">Roku Ultra Devices</h2>
          <span className="font-mono text-xs tabular-nums text-zinc-500">4 Slots</span>
        </div>

        <div
          role="group"
          aria-label="Target scope"
          className="grid grid-cols-3 gap-1 rounded-xl bg-[#15171D] p-1 border border-white/[0.06]"
        >
          {(
            [
              { id: 'single', label: 'Single' },
              { id: 'group', label: 'Group' },
              { id: 'all', label: 'All 4' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSetScope(opt.id)}
              className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                targetScope === opt.id
                  ? 'bg-[#262A34] text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Device Slots — Horizontal compact strip on small mobile, vertical stack on lg+ */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        {devices.map((device) => {
          const isActive = device.id === activeDeviceId;
          const isInGroup = groupIds.includes(device.id);
          const isTargeted =
            targetScope === 'all' ||
            (targetScope === 'single' && isActive) ||
            (targetScope === 'group' && isInGroup);

          const statusLabel =
            transportMode === 'practice'
              ? device.powerState === 'PowerOn'
                ? 'Simulated On'
                : 'Simulated Standby'
              : device.reachable === true
              ? device.powerState === 'PowerOn'
                ? 'Online'
                : 'Standby'
              : device.reachable === false
              ? 'Unreachable'
              : 'Not Checked';

          const statusColor =
            transportMode === 'practice'
              ? 'text-violet-300'
              : device.reachable === true
              ? 'text-emerald-400'
              : device.reachable === false
              ? 'text-amber-400'
              : 'text-zinc-500';

          return (
            <div
              key={device.id}
              className={`group relative rounded-xl border transition-colors ${
                isTargeted
                  ? 'border-violet-500/60 bg-[#181B23]'
                  : 'border-white/[0.07] bg-[#13151B] hover:border-white/[0.14]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (targetScope === 'group') {
                    onToggleGroupMember(device.id);
                  } else {
                    onSelectDevice(device.id);
                  }
                }}
                className="flex w-full items-start justify-between gap-3 p-3.5 text-left cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                      0{device.slot}
                    </span>
                    <span className="truncate font-display text-sm font-semibold text-white">
                      {device.name}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-400">
                    <span className="font-mono tabular-nums text-zinc-300">{device.ip}</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span className={statusColor}>{statusLabel}</span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-500">
                    <span className="truncate text-zinc-300">{device.activeApp}</span>
                    {device.muted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-400">Muted</span>
                      </>
                    )}
                    {device.findRemoteActive && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">Chime Sent</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  {targetScope === 'group' ? (
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                        isInGroup
                          ? 'border-violet-500 bg-violet-600 text-white'
                          : 'border-white/20 bg-transparent text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-zinc-500">
                      {targetScope === 'all' ? 'Synced' : isActive ? 'Active' : ''}
                    </span>
                  )}
                </div>
              </button>

              {transportMode === 'relay' && (
                <button
                  type="button"
                  onClick={() => onProbeDevice(device)}
                  disabled={probingId === device.id}
                  title={`Check LAN status for ${device.name}`}
                  aria-label={`Refresh status for ${device.name}`}
                  className="absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${probingId === device.id ? 'animate-spin text-violet-400' : ''}`}
                  />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick All-4 Broadcast Strip */}
      <div className="border-t border-white/[0.07] pt-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-300">All 4 Broadcast</h3>
          <span className="text-xs text-zinc-500">Instant LAN fan-out</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onQuickBroadcastAll('Play', 'Pause / Play All 4')}
            className="hw-key flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5 text-zinc-400" />
            <span>Play / Pause</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickBroadcastAll('VolumeMute', 'Mute All 4')}
            className="hw-key flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
          >
            <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
            <span>Mute All</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickBroadcastAll('Home', 'Home All 4')}
            className="hw-key flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer"
          >
            <Home className="h-3.5 w-3.5 text-zinc-400" />
            <span>Home All</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickBroadcastAll('PowerOff', 'Power Off All 4')}
            className="hw-key flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/[0.07] px-3 py-2 text-xs font-medium text-rose-300 whitespace-nowrap cursor-pointer"
          >
            <Power className="h-3.5 w-3.5 text-rose-400" />
            <span>All Off</span>
          </button>
        </div>

        {/* Multiviewer Keep Alive */}
        <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#13151B] p-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleKeepAlive}
              disabled={updatingKeepAlive}
              aria-pressed={keepAlive.enabled}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-55 ${
                keepAlive.enabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'hw-key border-white/[0.08] text-zinc-200'
              }`}
            >
              <Activity className="h-3.5 w-3.5 shrink-0" />
              <span>{keepAlive.enabled ? 'Keep Alive: On' : 'Keep Alive: Off'}</span>
            </button>

            <button
              type="button"
              onClick={onPulseKeepAliveNow}
              disabled={updatingKeepAlive}
              title="Send keep-alive wake pulse to all 4 Rokus right now"
              className="hw-key min-h-[42px] rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-300 hover:text-white whitespace-nowrap cursor-pointer disabled:opacity-55"
            >
              Pulse
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
            <span>
              {keepAlive.enabled
                ? `Multiviewer awake · Every ${keepAlive.intervalMinutes}m`
                : 'Prevent sleep across all 4 Rokus'}
            </span>
            {keepAlive.lastPulseSummary && (
              <span className="truncate font-mono text-zinc-300">
                {keepAlive.lastPulseSummary}
              </span>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
