import { useMemo, useState } from 'react';
import { RefreshCw, Search, Send } from 'lucide-react';
import type { RokuChannel, RokuDevice, TransportMode } from '../types/roku';

interface ChannelsViewProps {
  activeDevice: RokuDevice;
  allDevices: RokuDevice[];
  channels: RokuChannel[];
  transportMode: TransportMode;
  syncingApps: boolean;
  onSyncApps: () => void;
  onLaunchOnActive: (channel: RokuChannel) => void;
  onLaunchOnAll: (channel: RokuChannel) => void;
}

const CATEGORIES = ['All', 'Streaming', 'Live TV', 'Sports', 'Music', 'Media', 'Installed'] as const;

export function ChannelsView({
  activeDevice,
  allDevices,
  channels,
  transportMode,
  syncingApps,
  onSyncApps,
  onLaunchOnActive,
  onLaunchOnAll,
}: ChannelsViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const mergedChannels = useMemo(() => {
    const byId = new Map<string, RokuChannel>();
    for (const ch of activeDevice.installedApps) {
      byId.set(ch.id, ch);
    }
    for (const ch of channels) {
      if (!byId.has(ch.id)) {
        byId.set(ch.id, ch);
      }
    }
    return Array.from(byId.values());
  }, [activeDevice.installedApps, channels]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedChannels.filter((ch) => {
      if (category !== 'All') {
        if (category === 'Installed' && !ch.fromDevice) return false;
        if (category !== 'Installed' && ch.category !== category) return false;
      }
      if (q && !ch.name.toLowerCase().includes(q) && !ch.id.includes(q)) {
        return false;
      }
      return true;
    });
  }, [mergedChannels, query, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Channels & Apps
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Launch channels directly on {activeDevice.name} ({activeDevice.ip}) or across all{' '}
            {allDevices.length} Roku Ultras.
          </p>
        </div>

        <button
          type="button"
          onClick={onSyncApps}
          disabled={syncingApps || transportMode !== 'relay'}
          className="hw-key inline-flex h-10 items-center gap-2 self-start rounded-lg border border-white/[0.08] px-4 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer disabled:opacity-45 md:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncingApps ? 'animate-spin text-violet-400' : ''}`} />
          <span>
            {syncingApps
              ? 'Loading from Roku…'
              : transportMode === 'relay'
              ? `Sync Installed Apps from ${activeDevice.room}`
              : 'Sync Requires LAN Relay'}
          </span>
        </button>
      </div>

      {/* Search & Category Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter channels by name or ID…"
            className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#13151B] pl-10 pr-4 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#13151B] p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#262A34] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Channel Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#13151B] px-6 py-12 text-center">
          <p className="text-sm font-medium text-zinc-200">No channels match your filter.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Clear your search or sync installed apps directly from your Roku Ultra on the LAN.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
            }}
            className="hw-key mt-4 h-9 rounded-lg border border-white/[0.08] px-4 text-xs font-medium text-zinc-200 cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((channel) => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              activeDevice={activeDevice}
              transportMode={transportMode}
              onLaunchActive={() => onLaunchOnActive(channel)}
              onLaunchAll={() => onLaunchOnAll(channel)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ChannelCard({
  channel,
  activeDevice,
  transportMode,
  onLaunchActive,
  onLaunchAll,
}: {
  channel: RokuChannel;
  activeDevice: RokuDevice;
  transportMode: TransportMode;
  onLaunchActive: () => void;
  onLaunchAll: () => void;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#13151B] p-4">
      <div className="flex items-center gap-3">
        {channel.fromDevice && transportMode === 'relay' && !imgError ? (
          <img
            src={`/api/roku/icon?ip=${encodeURIComponent(activeDevice.ip)}&appId=${encodeURIComponent(channel.id)}`}
            alt={channel.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-11 w-14 shrink-0 rounded-lg object-cover bg-[#0B0D11]"
          />
        ) : (
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
            style={{ backgroundColor: channel.accent }}
          >
            {channel.monogram}
          </div>
        )}

        <div className="min-w-0">
          <h3 className="truncate font-display text-sm font-semibold text-white">
            {channel.name}
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
            <span>{channel.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">ID {channel.id}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onLaunchActive}
          className="hw-key flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
        >
          <Send className="h-3.5 w-3.5 text-violet-400" />
          <span className="truncate">{activeDevice.room}</span>
        </button>
        <button
          type="button"
          onClick={onLaunchAll}
          className="hw-key h-10 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-300 hover:text-white whitespace-nowrap cursor-pointer"
        >
          All 4
        </button>
      </div>
    </div>
  );
}
