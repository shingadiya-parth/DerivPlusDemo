import { DURATIONS, MARKETS, MAX_STAKE, MIN_STAKE, STAKE_PRESETS } from '../constants/markets';
import type {
  MarketSymbol,
  RiskConfig,
  StrategyConfig,
  TradeDuration,
} from '../types/trading';

interface ControlsPanelProps {
  symbol: MarketSymbol;
  onSymbolChange: (symbol: MarketSymbol) => void;
  duration: TradeDuration;
  onDurationChange: (duration: TradeDuration) => void;
  stake: number;
  onStakeChange: (stake: number) => void;
  strategyConfig: StrategyConfig;
  onStrategyConfigChange: (config: StrategyConfig) => void;
  riskConfig: RiskConfig;
  onRiskConfigChange: (config: RiskConfig) => void;
  isBotRunning: boolean;
  currency: string;
}

export function ControlsPanel({
  symbol,
  onSymbolChange,
  duration,
  onDurationChange,
  stake,
  onStakeChange,
  strategyConfig,
  onStrategyConfigChange,
  riskConfig,
  onRiskConfigChange,
  isBotRunning,
  currency,
}: ControlsPanelProps) {
  const smaInvalid =
    strategyConfig.fastPeriod < 2 || strategyConfig.slowPeriod <= strategyConfig.fastPeriod;

  const handleStakeInput = (raw: string) => {
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) {
      onStakeChange(MIN_STAKE);
      return;
    }
    onStakeChange(Math.min(MAX_STAKE, Math.max(MIN_STAKE, parsed)));
  };

  return (
    <div className="space-y-4">
      {/* Market & Trade Controls */}
      <section
        aria-label="Market and trade controls"
        className="bg-[#0F141C] border border-white/[0.07] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Trade Parameters
          </h2>
          <span className="text-xs text-slate-400">Rise / Fall</span>
        </div>

        {/* Asset Dropdown */}
        <div>
          <label
            htmlFor="market-select"
            className="block text-xs font-medium text-slate-400 mb-1.5"
          >
            Synthetic Market
          </label>
          <select
            id="market-select"
            value={symbol}
            onChange={(e) => onSymbolChange(e.target.value as MarketSymbol)}
            disabled={isBotRunning}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm text-slate-100 focus:outline-none focus:border-[#10E587]/60 focus:ring-1 focus:ring-[#10E587]/40 disabled:opacity-60 cursor-pointer"
          >
            {MARKETS.map((m) => (
              <option key={m.symbol} value={m.symbol} className="bg-[#0F141C] text-slate-100">
                {m.name} ({m.symbol})
              </option>
            ))}
          </select>
        </div>

        {/* Duration Buttons */}
        <div>
          <span className="block text-xs font-medium text-slate-400 mb-1.5">
            Duration (Seconds)
          </span>
          <div className="grid grid-cols-3 gap-2">
            {DURATIONS.map((d) => {
              const active = duration === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDurationChange(d)}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-sm font-mono font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#10E587]/15 text-[#10E587] border border-[#10E587]/45'
                      : 'bg-[#151C27] text-slate-300 border border-white/10 hover:bg-[#1C2534]'
                  }`}
                >
                  {d}s
                </button>
              );
            })}
          </div>
        </div>

        {/* Stake Input + Presets */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="stake-input" className="text-xs font-medium text-slate-400">
              Stake Amount ({currency})
            </label>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              ${MIN_STAKE} – ${MAX_STAKE}
            </span>
          </div>
          <div className="relative">
            <span
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm"
              aria-hidden="true"
            >
              $
            </span>
            <input
              id="stake-input"
              type="number"
              min={MIN_STAKE}
              max={MAX_STAKE}
              step="1"
              value={stake}
              onChange={(e) => handleStakeInput(e.target.value)}
              className="w-full min-h-[42px] pl-8 pr-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-[#10E587]/60 focus:ring-1 focus:ring-[#10E587]/40"
            />
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {STAKE_PRESETS.map((preset) => {
              const active = stake === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onStakeChange(preset)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-slate-100 text-[#080B10] border border-slate-100'
                      : 'bg-[#151C27] text-slate-300 border border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  ${preset}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Strategy Engine */}
      <section
        aria-label="Strategy parameters"
        className="bg-[#0F141C] border border-white/[0.07] rounded-xl p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100">
            SMA Crossover Strategy
          </h2>
          <span className="text-xs text-slate-500">Live ticks</span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Buys <span className="text-[#10E587] font-medium">RISE</span> when Fast SMA crosses above Slow SMA, and <span className="text-[#FF4560] font-medium">FALL</span> when it crosses below.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="fast-sma-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1.5"
            >
              <span className="w-2 h-0.5 bg-[#10E587] inline-block" aria-hidden="true" />
              Fast SMA
            </label>
            <input
              id="fast-sma-input"
              type="number"
              min={2}
              max={100}
              value={strategyConfig.fastPeriod}
              onChange={(e) => {
                const v = Math.max(2, Math.min(100, parseInt(e.target.value, 10) || 2));
                onStrategyConfigChange({ ...strategyConfig, fastPeriod: v });
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-[#10E587]/60"
            />
          </div>

          <div>
            <label
              htmlFor="slow-sma-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-1.5"
            >
              <span className="w-2 h-0.5 bg-amber-400 inline-block" aria-hidden="true" />
              Slow SMA
            </label>
            <input
              id="slow-sma-input"
              type="number"
              min={3}
              max={150}
              value={strategyConfig.slowPeriod}
              onChange={(e) => {
                const v = Math.max(3, Math.min(150, parseInt(e.target.value, 10) || 3));
                onStrategyConfigChange({ ...strategyConfig, slowPeriod: v });
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-amber-400/60"
            />
          </div>
        </div>

        {smaInvalid && (
          <p className="text-xs text-[#FF6B81]" role="alert">
            Fast SMA must be at least 2 and smaller than Slow SMA.
          </p>
        )}
      </section>

      {/* Risk Management */}
      <section
        aria-label="Risk management controls"
        className="bg-[#0F141C] border border-white/[0.07] rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-100">
            Risk Protection
          </h2>
          <span className="text-xs text-slate-500">Auto-stop rules</span>
        </div>

        {/* Max Consecutive Losses */}
        <div>
          <label
            htmlFor="max-loss-streak"
            className="block text-xs font-medium text-slate-400 mb-1.5"
          >
            Max Consecutive Losses
          </label>
          <input
            id="max-loss-streak"
            type="number"
            min={1}
            max={50}
            value={riskConfig.maxConsecutiveLosses}
            onChange={(e) => {
              const v = Math.max(1, Math.min(50, parseInt(e.target.value, 10) || 1));
              onRiskConfigChange({ ...riskConfig, maxConsecutiveLosses: v });
            }}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-slate-100 tabular-nums focus:outline-none focus:border-[#FF4560]/60"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Resets to 0 after any winning trade.
          </p>
        </div>

        {/* Stop-Loss Toggle + Input */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <label htmlFor="stop-loss-toggle" className="text-xs font-medium text-slate-200 cursor-pointer">
                Stop-Loss Limit
              </label>
              <p className="text-[11px] text-slate-500">Auto-stop if session P/L drops below limit</p>
            </div>
            <button
              id="stop-loss-toggle"
              type="button"
              role="switch"
              aria-checked={riskConfig.stopLossEnabled}
              onClick={() =>
                onRiskConfigChange({
                  ...riskConfig,
                  stopLossEnabled: !riskConfig.stopLossEnabled,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                riskConfig.stopLossEnabled ? 'bg-[#FF4560]' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  riskConfig.stopLossEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {riskConfig.stopLossEnabled && (
            <div className="relative">
              <span
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm"
                aria-hidden="true"
              >
                -$
              </span>
              <input
                aria-label="Stop-loss amount in dollars"
                type="number"
                min={1}
                max={10000}
                step="1"
                value={riskConfig.stopLossAmount}
                onChange={(e) => {
                  const v = Math.max(1, parseFloat(e.target.value) || 1);
                  onRiskConfigChange({ ...riskConfig, stopLossAmount: v });
                }}
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-[#FF6B81] tabular-nums focus:outline-none focus:border-[#FF4560]/60"
              />
            </div>
          )}
        </div>

        {/* Take-Profit Toggle: UNLIMITED vs Fixed */}
        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-200">Take-Profit</span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#080B10] border border-white/[0.06]">
              <button
                type="button"
                onClick={() =>
                  onRiskConfigChange({ ...riskConfig, takeProfitEnabled: false })
                }
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  !riskConfig.takeProfitEnabled
                    ? 'bg-[#10E587]/20 text-[#10E587]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                UNLIMITED
              </button>
              <button
                type="button"
                onClick={() =>
                  onRiskConfigChange({ ...riskConfig, takeProfitEnabled: true })
                }
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  riskConfig.takeProfitEnabled
                    ? 'bg-[#10E587]/20 text-[#10E587]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Fixed Target
              </button>
            </div>
          </div>

          {riskConfig.takeProfitEnabled ? (
            <div className="relative">
              <span
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-sm"
                aria-hidden="true"
              >
                +$
              </span>
              <input
                aria-label="Take-profit target in dollars"
                type="number"
                min={1}
                max={100000}
                step="1"
                value={riskConfig.takeProfitAmount}
                onChange={(e) => {
                  const v = Math.max(1, parseFloat(e.target.value) || 1);
                  onRiskConfigChange({ ...riskConfig, takeProfitAmount: v });
                }}
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-lg bg-[#151C27] border border-white/10 text-sm font-mono font-semibold text-[#10E587] tabular-nums focus:outline-none focus:border-[#10E587]/60"
              />
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Bot keeps trading indefinitely while winning until stopped manually or by a loss rule.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
