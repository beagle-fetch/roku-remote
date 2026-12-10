import { useState } from 'react';
import {
  ArrowLeft,
  Asterisk,
  BellRing,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FastForward,
  Home,
  Play,
  Power,
  Rewind,
  RotateCcw,
  Search,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CommandFeedback, RokuDevice, RokuKey, TransportMode } from '../types/roku';

interface RemoteHandsetProps {
  targetDevices: RokuDevice[];
  activeKey: RokuKey | null;
  feedback: CommandFeedback | null;
  transportMode: TransportMode;
  keyboardEnabled: boolean;
  onPressKey: (key: RokuKey, label?: string) => void;
  onSwitchToPractice: () => void;
}

const INPUT_KEYS: Array<{ key: RokuKey; label: string }> = [
  { key: 'InputHDMI1', label: 'HDMI 1' },
  { key: 'InputHDMI2', label: 'HDMI 2' },
  { key: 'InputHDMI3', label: 'HDMI 3' },
  { key: 'InputHDMI4', label: 'HDMI 4' },
  { key: 'InputTuner', label: 'Live TV' },
  { key: 'PowerOn', label: 'Wake' },
  { key: 'PowerOff', label: 'Sleep' },
  { key: 'ChannelUp', label: 'Ch +' },
  { key: 'ChannelDown', label: 'Ch -' },
];

export function RemoteHandset({
  targetDevices,
  activeKey,
  feedback,
  transportMode,
  keyboardEnabled,
  onPressKey,
  onSwitchToPractice,
}: RemoteHandsetProps) {
  const [showInputs, setShowInputs] = useState(false);

  const primaryDevice = targetDevices[0];
  const isMulti = targetDevices.length > 1;
  const targetTitle = isMulti
    ? `Synced Group (${targetDevices.length} Rokus)`
    : primaryDevice
    ? primaryDevice.name
    : 'No Device Selected';
  const targetSubtitle = isMulti
    ? targetDevices.map((d) => d.room).join(' · ')
    : primaryDevice
    ? `${primaryDevice.ip}:8060 · ${primaryDevice.activeApp}`
    : 'Select a Roku Ultra to begin';

  const keyClass = (key: RokuKey) =>
    activeKey === key ? 'hw-key hw-key-active ring-1 ring-violet-400/70' : 'hw-key';

  return (
    <section aria-label="Roku Ultra Remote Control" className="flex flex-col items-center">
      <div className="remote-chassis w-full max-w-[368px] rounded-[34px] border border-white/[0.09] p-5 sm:p-6">
        {/* Top Bezel OLED Readout */}
        <div className="mb-5 rounded-2xl border border-white/[0.07] bg-[#0B0D11] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-display text-sm font-semibold text-white">
              {targetTitle}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-zinc-400 whitespace-nowrap shrink-0">
              {transportMode === 'relay' ? 'Server Relay' : 'Practice'}
            </span>
          </div>

          <div className="mt-1 truncate font-mono text-[11px] tabular-nums text-zinc-400">
            {targetSubtitle}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
            {feedback ? (
              <>
                <span className="truncate text-zinc-300 shrink-0">
                  {feedback.label}
                </span>
                <span
                  className={`font-mono tabular-nums text-right ${
                    feedback.status === 'error'
                      ? 'text-amber-400'
                      : feedback.status === 'simulated'
                      ? 'text-violet-300'
                      : 'text-emerald-400'
                  }`}
                >
                  {feedback.detail}
                </span>
              </>
            ) : (
              <>
                <span className="text-zinc-500">Ready via server relay</span>
                <span className="font-mono text-zinc-500">
                  {keyboardEnabled ? 'Keys On' : 'Touch / Click'}
                </span>
              </>
            )}
          </div>

          {feedback?.status === 'error' && transportMode !== 'practice' && (
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px] text-zinc-400">
              <span className="truncate">
                {feedback.detail.includes('403')
                  ? 'Roku OS blocked keypress in Limited/Default mode'
                  : 'Server could not complete command'}
              </span>
              <button
                type="button"
                onClick={onSwitchToPractice}
                className="font-medium text-violet-400 hover:text-violet-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Practice Mode
              </button>
            </div>
          )}
        </div>

        {/* Row 1: Power & Find Remote (Roku Ultra Signature Feature) */}
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onPressKey('Power', 'Power Toggle')}
            aria-label="Power"
            title="Power Toggle"
            className={`${keyClass('Power')} flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.08] text-rose-400 cursor-pointer`}
          >
            <Power className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => onPressKey('FindRemote', 'Find Remote Chime')}
            aria-label="Find Lost Remote"
            title="Ring physical Roku Ultra remote finder"
            className={`${keyClass('FindRemote')} flex h-11 items-center gap-2 rounded-full border border-white/[0.08] px-4 text-xs font-medium text-amber-300 whitespace-nowrap cursor-pointer`}
          >
            <BellRing className="h-4 w-4" />
            <span>Find Remote</span>
          </button>
        </div>

        {/* Row 2: Back & Home */}
        <div className="mb-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onPressKey('Back', 'Back')}
            aria-label="Back"
            className={`${keyClass('Back')} flex h-12 items-center justify-center gap-2 rounded-xl border border-white/[0.08] text-sm font-medium text-zinc-100 cursor-pointer`}
          >
            <ArrowLeft className="h-4 w-4 text-zinc-300" />
            <span>Back</span>
          </button>
          <button
            type="button"
            onClick={() => onPressKey('Home', 'Home')}
            aria-label="Home"
            className={`${keyClass('Home')} flex h-12 items-center justify-center gap-2 rounded-xl border border-white/[0.08] text-sm font-medium text-zinc-100 cursor-pointer`}
          >
            <Home className="h-4 w-4 text-zinc-300" />
            <span>Home</span>
          </button>
        </div>

        {/* Center Sculpted Circular D-Pad */}
        <div className="my-5 flex items-center justify-center">
          <div className="dpad-well relative h-[212px] w-[212px] rounded-full border border-white/[0.09] p-2">
            {/* Up */}
            <button
              type="button"
              onClick={() => onPressKey('Up', 'Up')}
              aria-label="Up"
              className={`absolute top-2 left-1/2 flex h-14 w-16 -translate-x-1/2 items-center justify-center rounded-t-3xl rounded-b-lg text-zinc-200 hover:bg-white/[0.06] active:scale-95 transition-transform cursor-pointer ${
                activeKey === 'Up' ? 'bg-violet-500/25 text-white' : ''
              }`}
            >
              <ChevronUp className="h-6 w-6" />
            </button>

            {/* Down */}
            <button
              type="button"
              onClick={() => onPressKey('Down', 'Down')}
              aria-label="Down"
              className={`absolute bottom-2 left-1/2 flex h-14 w-16 -translate-x-1/2 items-center justify-center rounded-b-3xl rounded-t-lg text-zinc-200 hover:bg-white/[0.06] active:scale-95 transition-transform cursor-pointer ${
                activeKey === 'Down' ? 'bg-violet-500/25 text-white' : ''
              }`}
            >
              <ChevronDown className="h-6 w-6" />
            </button>

            {/* Left */}
            <button
              type="button"
              onClick={() => onPressKey('Left', 'Left')}
              aria-label="Left"
              className={`absolute left-2 top-1/2 flex h-16 w-14 -translate-y-1/2 items-center justify-center rounded-l-3xl rounded-r-lg text-zinc-200 hover:bg-white/[0.06] active:scale-95 transition-transform cursor-pointer ${
                activeKey === 'Left' ? 'bg-violet-500/25 text-white' : ''
              }`}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* Right */}
            <button
              type="button"
              onClick={() => onPressKey('Right', 'Right')}
              aria-label="Right"
              className={`absolute right-2 top-1/2 flex h-16 w-14 -translate-y-1/2 items-center justify-center rounded-r-3xl rounded-l-lg text-zinc-200 hover:bg-white/[0.06] active:scale-95 transition-transform cursor-pointer ${
                activeKey === 'Right' ? 'bg-violet-500/25 text-white' : ''
              }`}
            >
              <ChevronRight className="h-6 w-6" />
            </button>

            {/* Center OK Actuator */}
            <button
              type="button"
              onClick={() => onPressKey('Select', 'OK / Select')}
              aria-label="OK"
              className={`hw-key-accent absolute top-1/2 left-1/2 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-violet-300/30 font-display text-sm font-semibold tracking-wide text-white cursor-pointer ${
                activeKey === 'Select' ? 'scale-95 brightness-110' : ''
              }`}
            >
              OK
            </button>
          </div>
        </div>

        {/* Row 3: Instant Replay, Search, Options (*) */}
        <div className="mb-3 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onPressKey('InstantReplay', 'Instant Replay')}
            aria-label="Instant Replay"
            title="Instant Replay"
            className={`${keyClass('InstantReplay')} flex h-12 flex-col items-center justify-center rounded-xl border border-white/[0.08] text-zinc-200 cursor-pointer`}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onPressKey('Search', 'Search')}
            aria-label="Search"
            title="Search"
            className={`${keyClass('Search')} flex h-12 flex-col items-center justify-center rounded-xl border border-white/[0.08] text-zinc-200 cursor-pointer`}
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onPressKey('Info', 'Options (*)')}
            aria-label="Options Star"
            title="Options (*)"
            className={`${keyClass('Info')} flex h-12 flex-col items-center justify-center rounded-xl border border-white/[0.08] text-zinc-200 cursor-pointer`}
          >
            <Asterisk className="h-5 w-5" />
          </button>
        </div>

        {/* Row 4: Playback Transport */}
        <div className="mb-4 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onPressKey('Rev', 'Rewind')}
            aria-label="Rewind"
            className={`${keyClass('Rev')} flex h-12 items-center justify-center rounded-xl border border-white/[0.08] text-zinc-200 cursor-pointer`}
          >
            <Rewind className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onPressKey('Play', 'Play / Pause')}
            aria-label="Play or Pause"
            className={`${keyClass('Play')} flex h-12 items-center justify-center rounded-xl border border-white/[0.12] text-white cursor-pointer`}
          >
            <Play className="h-4 w-4 fill-current" />
          </button>
          <button
            type="button"
            onClick={() => onPressKey('Fwd', 'Fast Forward')}
            aria-label="Fast Forward"
            className={`${keyClass('Fwd')} flex h-12 items-center justify-center rounded-xl border border-white/[0.08] text-zinc-200 cursor-pointer`}
          >
            <FastForward className="h-4 w-4" />
          </button>
        </div>

        {/* Row 5: Volume Rocker & Mute */}
        <div className="grid grid-cols-3 gap-2.5 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={() => onPressKey('VolumeDown', 'Volume Down')}
            aria-label="Volume Down"
            className={`${keyClass('VolumeDown')} flex h-12 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer`}
          >
            <Volume1 className="h-4 w-4 text-zinc-300" />
            <span>Vol -</span>
          </button>
          <button
            type="button"
            onClick={() => onPressKey('VolumeMute', 'Mute')}
            aria-label="Mute"
            className={`${keyClass('VolumeMute')} flex h-12 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer`}
          >
            <VolumeX className="h-4 w-4 text-zinc-300" />
            <span>Mute</span>
          </button>
          <button
            type="button"
            onClick={() => onPressKey('VolumeUp', 'Volume Up')}
            aria-label="Volume Up"
            className={`${keyClass('VolumeUp')} flex h-12 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer`}
          >
            <Volume2 className="h-4 w-4 text-zinc-300" />
            <span>Vol +</span>
          </button>
        </div>

        {/* Collapsible TV Inputs & Discrete Power */}
        <div className="mt-4 border-t border-white/[0.07] pt-3">
          <button
            type="button"
            onClick={() => setShowInputs((v) => !v)}
            className="flex w-full items-center justify-between py-1 text-xs font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Tv className="h-3.5 w-3.5" />
              <span>TV Inputs & Discrete Controls</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showInputs ? 'rotate-180' : ''}`}
            />
          </button>

          {showInputs && (
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {INPUT_KEYS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onPressKey(item.key, item.label)}
                  className={`${keyClass(item.key)} h-10 rounded-lg border border-white/[0.07] text-xs font-medium text-zinc-200 whitespace-nowrap cursor-pointer`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
