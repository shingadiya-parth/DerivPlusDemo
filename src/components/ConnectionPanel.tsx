import { useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import type { AccountMode, ConnectionState, DerivAccount } from '../types/trading';

interface ConnectionPanelProps {
  apiToken: string;
  onApiTokenChange: (val: string) => void;
  appId: string;
  onAppIdChange: (val: string) => void;
  accountMode: AccountMode;
  onAccountModeChange: (mode: AccountMode) => void;
  connectionState: ConnectionState;
  connectionError: string | null;
  account: DerivAccount | null;
  isAccountMismatch: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  isBotRunning: boolean;
}

export function ConnectionPanel({
  apiToken,
  onApiTokenChange,
  appId,
  onAppIdChange,
  accountMode,
  onAccountModeChange,
  connectionState,
  connectionError,
  account,
  isAccountMismatch,
  onConnect,
  onDisconnect,
  isBotRunning,
}: ConnectionPanelProps) {
  const [showToken, setShowToken] = useState(false);

  const isConnected = connectionState === 'connected' && account !== null;
  const isBusy = connectionState === 'connecting' || connectionState === 'authorizing';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnected) {
      onDisconnect();
    } else {
      onConnect();
    }
  };

  return (
    <section
      aria-label="Deriv API connection and account mode"
      className="bg-[#0F141C] border border-white/[0.07] rounded-xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 className="font-display text-base font-semibold text-slate-100">
          Account Connection
        </h2>
        <span className="text-xs text-slate-500">Client-side only</span>
      </div>

      {/* Mode Toggle: DEMO vs REAL */}
      <div
        role="radiogroup"
        aria-label="Trading account mode"
        className="grid grid-cols-2 gap-1 p-1 bg-[#080B10] border border-white/[0.06] rounded-lg mb-4"
      >
        <button
          type="button"
          role="radio"
          aria-checked={accountMode === 'DEMO'}
          onClick={() => onAccountModeChange('DEMO')}
          className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            accountMode === 'DEMO'
              ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          DEMO Account
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={accountMode === 'REAL'}
          onClick={() => onAccountModeChange('REAL')}
          className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            accountMode === 'REAL'
              ? 'bg-[#FF4560]/20 text-[#FF6B81] border border-[#FF4560]/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          REAL Account
        </button>
      </div>

      {/* Mode-specific contextual banner */}
      {accountMode === 'REAL' ? (
        <div className="mb-4 p-3 rounded-lg bg-[#FF4560]/10 border border-[#FF4560]/30 flex items-start gap-2.5 text-xs text-[#FF8A9B]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF4560]" aria-hidden="true" />
          <p className="leading-relaxed">
            Real money mode active. Automated trades execute directly against your live Deriv balance. Verify your stake and stop-loss limits carefully.
          </p>
        </div>
      ) : (
        <div className="mb-4 p-3 rounded-lg bg-sky-500/[0.07] border border-sky-500/20 flex items-start gap-2.5 text-xs text-sky-300/90">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" aria-hidden="true" />
          <p className="leading-relaxed">
            Virtual practice mode. Test your SMA crossover settings risk-free before switching to a Real API token.
          </p>
        </div>
      )}

      {/* Account mismatch warning */}
      {isConnected && isAccountMismatch && account && (
        <div className="mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
          <p className="leading-relaxed">
            Mode mismatch: You selected <strong>{accountMode}</strong>, but connected account{' '}
            <span className="font-mono">{account.loginid}</span> is a{' '}
            <strong>{account.isVirtual ? 'DEMO' : 'REAL'}</strong> account. Auto-trading is paused until matched.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Deriv API Token */}
        <div>
          <label
            htmlFor="deriv-api-token"
            className="block text-xs font-medium text-slate-400 mb-1.5"
          >
            Deriv API Token
          </label>
          <div className="relative">
            <input
              id="deriv-api-token"
              type={showToken ? 'text' : 'password'}
              value={apiToken}
              onChange={(e) => onApiTokenChange(e.target.value)}
              placeholder="Paste token with Read & Trade scopes"
              autoComplete="off"
              spellCheck={false}
              disabled={isConnected || isBusy}
              className="w-full min-h-[42px] pl-3.5 pr-11 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono text-slate-100 placeholder:text-slate-600 placeholder:font-sans focus:outline-none focus:border-[#10E587]/60 focus:ring-1 focus:ring-[#10E587]/40 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowToken((prev) => !prev)}
              aria-label={showToken ? 'Hide API token' : 'Show API token'}
              className="absolute right-0 top-0 h-full w-11 flex items-center justify-center text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              {showToken ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Stored only in memory. Connects directly to{' '}
            <span className="font-mono text-slate-400">ws.derivws.com</span> (fallback:{' '}
            <span className="font-mono text-slate-400">ws.binaryws.com</span>).
          </p>
        </div>

        {/* App ID */}
        <div>
          <label
            htmlFor="deriv-app-id"
            className="block text-xs font-medium text-slate-400 mb-1.5"
          >
            App ID
          </label>
          <input
            id="deriv-app-id"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={appId}
            onChange={(e) => onAppIdChange(e.target.value.trim())}
            placeholder="1089 or alphanumeric App ID"
            disabled={isConnected || isBusy}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-[#10E587]/60 focus:ring-1 focus:ring-[#10E587]/40 disabled:opacity-60"
          />
        </div>

        {/* Error display */}
        {connectionError && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-[#FF4560]/10 border border-[#FF4560]/30 text-[11px] font-mono text-[#FF8A9B] leading-relaxed break-words"
          >
            {connectionError}
          </div>
        )}

        {/* Connected summary */}
        {isConnected && account && (
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Account ID</span>
              <span className="font-mono text-slate-200">
                {account.loginid} · {account.isVirtual ? 'DEMO' : 'REAL'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Live Balance</span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {account.balance.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                {account.currency}
              </span>
            </div>
          </div>
        )}

        {/* Connect / Disconnect button */}
        <button
          type="submit"
          disabled={isBusy || (isConnected && isBotRunning)}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isConnected
              ? 'bg-[#151C27] hover:bg-[#1E2736] text-slate-200 border border-white/10'
              : accountMode === 'REAL'
              ? 'bg-amber-500 hover:bg-amber-400 text-[#080B10]'
              : 'bg-sky-500 hover:bg-sky-400 text-[#080B10]'
          }`}
        >
          {isBusy ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>{connectionState === 'authorizing' ? 'Authorizing...' : 'Connecting...'}</span>
            </>
          ) : isConnected ? (
            <span>Disconnect</span>
          ) : (
            <span>Connect to Deriv</span>
          )}
        </button>

        {isConnected && isBotRunning && (
          <p className="text-[11px] text-center text-slate-500">
            Stop the bot before disconnecting your account.
          </p>
        )}
      </form>
    </section>
  );
}
