import { Wifi, WifiOff, Loader2 } from 'lucide-react';
import type { AccountMode, ConnectionState, DerivAccount } from '../types/trading';

interface HeaderProps {
  connectionState: ConnectionState;
  account: DerivAccount | null;
  accountMode: AccountMode;
  onToggleConnectionPanel: () => void;
  showConnectionPanel: boolean;
}

export function Header({
  connectionState,
  account,
  accountMode,
  onToggleConnectionPanel,
  showConnectionPanel,
}: HeaderProps) {
  const isConnected = connectionState === 'connected' && account !== null;
  const isBusy = connectionState === 'connecting' || connectionState === 'authorizing';

  const statusText =
    connectionState === 'connected'
      ? 'Connected'
      : connectionState === 'authorizing'
      ? 'Authorizing'
      : connectionState === 'connecting'
      ? 'Connecting'
      : connectionState === 'error'
      ? 'Error'
      : 'Disconnected';

  const statusColor =
    connectionState === 'connected'
      ? 'text-[#10E587]'
      : isBusy
      ? 'text-amber-400'
      : connectionState === 'error'
      ? 'text-[#FF4560]'
      : 'text-slate-400';

  const dotColor =
    connectionState === 'connected'
      ? 'bg-[#10E587]'
      : isBusy
      ? 'bg-amber-400 animate-pulse'
      : connectionState === 'error'
      ? 'bg-[#FF4560]'
      : 'bg-slate-600';

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#080B10]/90 backdrop-blur-md border-b border-white/[0.07]">
      <div className="max-w-[1440px] mx-auto h-full px-4 lg:px-6 flex items-center justify-between gap-4">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          Deriv Pulse
        </a>

        {/* Zone 2: Live balance & WebSocket connection status */}
        <div className="flex items-center gap-4 min-w-0">
          {isConnected && account && (
            <div className="hidden sm:flex items-center gap-2 text-sm tabular-nums whitespace-nowrap shrink-0">
              <span
                className={
                  account.isVirtual
                    ? 'text-sky-400 font-medium text-xs'
                    : 'text-[#FF4560] font-semibold text-xs'
                }
              >
                {account.isVirtual ? 'DEMO' : 'REAL'}
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono font-semibold text-slate-100">
                {account.balance.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                <span className="text-slate-400 font-normal">{account.currency}</span>
              </span>
              <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs text-slate-500 hidden md:inline">
                {account.loginid}
              </span>
            </div>
          )}

          <div className={`flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${statusColor}`}>
            {/* Real live WebSocket telemetry dot */}
            <span className={`w-2 h-2 rounded-full ${dotColor}`} aria-hidden="true" />
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin hidden sm:block" aria-hidden="true" />
            ) : isConnected ? (
              <Wifi className="w-3.5 h-3.5 hidden sm:block" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 hidden sm:block" aria-hidden="true" />
            )}
            <span>{statusText}</span>
          </div>
        </div>

        {/* Zone 3: Single primary header action */}
        <button
          type="button"
          onClick={onToggleConnectionPanel}
          className={`px-3.5 py-2 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            accountMode === 'REAL' && !isConnected
              ? 'border-amber-500/40 text-amber-300 bg-amber-500/10 hover:bg-amber-500/20'
              : showConnectionPanel
              ? 'border-white/15 text-slate-200 bg-[#151C27] hover:bg-[#1C2534]'
              : 'border-white/10 text-slate-300 bg-[#0F141C] hover:bg-[#151C27]'
          }`}
        >
          {isConnected ? (showConnectionPanel ? 'Hide Account' : 'Account') : 'Connect API'}
        </button>
      </div>
    </header>
  );
}
