import { useState } from 'react';
import {
  CornerDownLeft,
  Delete,
  Keyboard,
  Play,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RokuChannel, RokuKey, RokuMacro, TransportMode } from '../types/roku';

interface CompanionPanelProps {
  pinnedChannels: RokuChannel[];
  macros: RokuMacro[];
  activeDeviceIp?: string;
  transportMode: TransportMode;
  keyboardEnabled: boolean;
  soundEnabled: boolean;
  sendingText: boolean;
  runningMacroId: string | null;
  onToggleKeyboard: () => void;
  onToggleSound: () => void;
  onChangeTransport: (mode: TransportMode) => void;
  onSendText: (text: string, submit: boolean) => Promise<void>;
  onPressKey: (key: RokuKey, label?: string) => void;
  onLaunchChannel: (channel: RokuChannel) => void;
  onRunMacro: (macro: RokuMacro) => void;
  onAddMacro: (macro: RokuMacro) => void;
  onDeleteMacro: (id: string) => void;
  onOpenAllChannels: () => void;
}

export function CompanionPanel({
  pinnedChannels,
  macros,
  activeDeviceIp,
  transportMode,
  keyboardEnabled,
  soundEnabled,
  sendingText,
  runningMacroId,
  onToggleKeyboard,
  onToggleSound,
  onChangeTransport,
  onSendText,
  onPressKey,
  onLaunchChannel,
  onRunMacro,
  onAddMacro,
  onDeleteMacro,
  onOpenAllChannels,
}: CompanionPanelProps) {
  const [textInput, setTextInput] = useState('');
  const [showNewMacro, setShowNewMacro] = useState(false);
  const [macroName, setMacroName] = useState('');
  const [macroAppId, setMacroAppId] = useState('12');
  const [macroTargetAll, setMacroTargetAll] = useState(false);

  const handleSubmitText = async (submitEnter: boolean) => {
    const trimmed = textInput.trim();
    if (!trimmed) return;
    await onSendText(trimmed, submitEnter);
    setTextInput('');
  };

  const handleCreateMacro = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = macroName.trim();
    if (!cleanName) return;
    const channel = pinnedChannels.find((c) => c.id === macroAppId);
    const created: RokuMacro = {
      id: `macro-${Date.now()}`,
      name: cleanName,
      description: `${macroTargetAll ? 'All 4 Rokus' : 'Active Roku'} · Wake & launch ${channel?.name || 'Channel'}`,
      targetAll: macroTargetAll,
      steps: [
        { type: 'key', value: 'PowerOn', label: 'Power On', delayMs: 350 },
        { type: 'launch', value: macroAppId, label: `Launch ${channel?.name || macroAppId}`, delayMs: 250 },
      ],
    };
    onAddMacro(created);
    setMacroName('');
    setShowNewMacro(false);
  };

  return (
    <aside className="flex flex-col gap-6">
      {/* Direct Text / Search Entry */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Keyboard Input</h2>
          <span className="text-xs text-zinc-500">Streams directly to Roku text fields</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitText(true);
          }}
          className="flex flex-col gap-2.5"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            maxLength={120}
            placeholder="Type movie title, search query, or email…"
            className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0D11] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSubmitText(false)}
              disabled={sendingText || !textInput.trim()}
              className="hw-key flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send Text</span>
            </button>
            <button
              type="submit"
              disabled={sendingText || !textInput.trim()}
              className="hw-key-accent flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-45"
            >
              <CornerDownLeft className="h-3.5 w-3.5" />
              <span>Send + Enter</span>
            </button>
            <button
              type="button"
              onClick={() => onPressKey('Backspace', 'Backspace')}
              aria-label="Send Backspace to Roku"
              title="Send Backspace"
              className="hw-key flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-300 cursor-pointer"
            >
              <Delete className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Quick Launch Channels */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Quick Launch</h2>
          <button
            type="button"
            onClick={onOpenAllChannels}
            className="text-xs font-medium text-violet-400 hover:text-violet-300 cursor-pointer"
          >
            All Channels
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {pinnedChannels.slice(0, 8).map((channel) => (
            <button
              key={channel.id}
              type="button"
              onClick={() => onLaunchChannel(channel)}
              className="hw-key flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/[0.07] px-3 py-2 text-left cursor-pointer"
            >
              <ChannelBadge
                channel={channel}
                activeDeviceIp={activeDeviceIp}
                transportMode={transportMode}
              />
              <span className="truncate text-xs font-medium text-zinc-100">{channel.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Multi-Room Macros */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-white">Macros</h2>
          <button
            type="button"
            onClick={() => setShowNewMacro((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showNewMacro ? 'Close' : 'New Macro'}</span>
          </button>
        </div>

        {showNewMacro && (
          <form
            onSubmit={handleCreateMacro}
            className="mb-3 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0B0D11] p-3"
          >
            <input
              type="text"
              value={macroName}
              onChange={(e) => setMacroName(e.target.value)}
              placeholder="Macro name (e.g. Sports Time)"
              maxLength={40}
              className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#151820] px-3 text-xs text-white placeholder:text-zinc-500"
            />
            <div className="flex items-center gap-2">
              <select
                value={macroAppId}
                onChange={(e) => setMacroAppId(e.target.value)}
                aria-label="Channel to launch"
                className="h-9 flex-1 rounded-lg border border-white/[0.09] bg-[#151820] px-2.5 text-xs text-zinc-200"
              >
                {pinnedChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Launch {ch.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5 text-xs text-zinc-300 whitespace-nowrap cursor-pointer">
                <input
                  type="checkbox"
                  checked={macroTargetAll}
                  onChange={(e) => setMacroTargetAll(e.target.checked)}
                  className="accent-violet-500"
                />
                <span>All 4</span>
              </label>
            </div>
            <button
              type="submit"
              disabled={!macroName.trim()}
              className="hw-key-accent h-9 w-full rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
            >
              Save Macro
            </button>
          </form>
        )}

        <div className="divide-y divide-white/[0.06]">
          {macros.map((macro) => {
            const isDefault = macro.id.startsWith('macro-') && macro.id.length < 20;
            return (
              <div key={macro.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-zinc-100">{macro.name}</span>
                    <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                      {macro.targetAll ? 'All 4' : 'Target'}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-zinc-400">{macro.description}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => onDeleteMacro(macro.id)}
                      aria-label={`Delete ${macro.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRunMacro(macro)}
                    disabled={runningMacroId === macro.id}
                    className="hw-key inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 text-xs font-medium text-zinc-100 whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <Play className="h-3 w-3 fill-current text-violet-400" />
                    <span>{runningMacroId === macro.id ? 'Running…' : 'Run'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ergonomics & Connection Mode Bar */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#13151B] p-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleKeyboard}
            className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              keyboardEnabled
                ? 'border-violet-500/50 bg-violet-500/10 text-violet-200'
                : 'border-white/[0.08] bg-[#191C24] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>{keyboardEnabled ? 'Keyboard Keys On' : 'Keyboard Keys Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute tactile click sound' : 'Enable tactile click sound'}
            className={`flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              soundEnabled
                ? 'border-white/[0.12] bg-[#1C2029] text-zinc-200'
                : 'border-white/[0.07] bg-[#151820] text-zinc-500'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D11] p-1 border border-white/[0.06]">
          {(
            [
              { id: 'relay', label: 'LAN Relay' },
              { id: 'direct', label: 'Direct ECP' },
              { id: 'practice', label: 'Practice' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeTransport(m.id)}
              className={`rounded-md py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                transportMode === m.id
                  ? 'bg-[#262A34] text-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {keyboardEnabled && (
          <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
            Shortcuts: Arrows navigate · Enter selects · Esc goes back · Space plays/pauses · H home · M mute · +/- volume
          </p>
        )}
      </section>
    </aside>
  );
}

function ChannelBadge({
  channel,
  activeDeviceIp,
  transportMode,
}: {
  channel: RokuChannel;
  activeDeviceIp?: string;
  transportMode: TransportMode;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (channel.fromDevice && activeDeviceIp && transportMode === 'relay' && !imgFailed) {
    return (
      <img
        src={`/api/roku/icon?ip=${encodeURIComponent(activeDeviceIp)}&appId=${encodeURIComponent(channel.id)}`}
        alt={channel.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-7 w-9 shrink-0 rounded-md object-cover bg-[#0B0D11]"
      />
    );
  }

  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-display text-[11px] font-bold text-white"
      style={{ backgroundColor: channel.accent }}
    >
      {channel.monogram}
    </span>
  );
}
