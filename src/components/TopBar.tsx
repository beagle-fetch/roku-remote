import { Grid2x2, Radio, Settings2, Smartphone, Tv } from 'lucide-react';
import type { ViewTab } from '../types/roku';

interface TopBarProps {
  activeView: ViewTab;
  onSelectView: (view: ViewTab) => void;
  onOpenDiscover: () => void;
  discovering: boolean;
}

const NAV_ITEMS: Array<{ id: ViewTab; label: string }> = [
  { id: 'remote', label: 'Remote' },
  { id: 'quad', label: 'All 4 Deck' },
  { id: 'channels', label: 'Channels' },
  { id: 'setup', label: 'Setup' },
];

export function TopBar({ activeView, onSelectView, onOpenDiscover, discovering }: TopBarProps) {
  return (
    <>
      <header className="w-full border-b border-white/[0.08] bg-[#0E0F12]/95 md:sticky md:top-0 md:z-30 md:backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onSelectView('remote')}
            className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-violet-300 transition-colors"
          >
            RokuDeck
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-violet-500"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenDiscover}
              disabled={discovering}
              className="hw-key-accent inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>{discovering ? 'Scanning LAN…' : 'Discover LAN'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb-zone tab navigation (<10% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-4 border-t border-white/[0.08] bg-[#12141A]/95 backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => onSelectView('remote')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'remote' ? 'text-violet-400' : 'text-zinc-400'
          }`}
        >
          <Smartphone className="h-5 w-5" />
          <span>Remote</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('quad')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'quad' ? 'text-violet-400' : 'text-zinc-400'
          }`}
        >
          <Grid2x2 className="h-5 w-5" />
          <span>All 4</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('channels')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'channels' ? 'text-violet-400' : 'text-zinc-400'
          }`}
        >
          <Tv className="h-5 w-5" />
          <span>Channels</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectView('setup')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
            activeView === 'setup' ? 'text-violet-400' : 'text-zinc-400'
          }`}
        >
          <Settings2 className="h-5 w-5" />
          <span>Setup</span>
        </button>
      </nav>
    </>
  );
}
