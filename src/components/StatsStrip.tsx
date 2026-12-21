import type { SessionStats } from '../types/trading';

interface StatsStripProps {
  stats: SessionStats;
  maxConsecutiveLosses: number;
  currency: string;
}

export function StatsStrip({ stats, maxConsecutiveLosses, currency }: StatsStripProps) {
  const plPositive = stats.totalPL > 0;
  const plNegative = stats.totalPL < 0;
  const plPrefix = plPositive ? '+' : '';
  const streakRatio =
    maxConsecutiveLosses > 0 ? Math.min(1, stats.consecutiveLosses / maxConsecutiveLosses) : 0;
  const streakDanger = streakRatio >= 0.8;
  const streakWarn = streakRatio >= 0.5 && !streakDanger;

  return (
    <section
      aria-label="Session performance statistics"
      className="grid grid-cols-2 sm:grid-cols-4 bg-[#0F141C] border border-white/[0.07] rounded-xl divide-y sm:divide-y-0 divide-x divide-white/[0.07] overflow-hidden"
    >
      {/* Total P/L */}
      <div className="px-4 py-3.5 sm:px-5">
        <div className="text-xs text-slate-400">Session P/L</div>
        <div
          className={`mt-1 font-mono text-xl sm:text-2xl font-semibold tabular-nums tracking-tight ${
            plPositive ? 'text-[#10E587]' : plNegative ? 'text-[#FF4560]' : 'text-slate-100'
          }`}
        >
          {plPrefix}
          {stats.totalPL.toFixed(2)}{' '}
          <span className="text-xs font-normal text-slate-500">{currency}</span>
        </div>
      </div>

      {/* Wins */}
      <div className="px-4 py-3.5 sm:px-5">
        <div className="text-xs text-slate-400">Wins</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#10E587]">
            {stats.wins}
          </span>
          {stats.totalTrades > 0 && (
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {stats.winRate.toFixed(0)}%
            </span>
          )}
        </div>
      </div>

      {/* Losses */}
      <div className="px-4 py-3.5 sm:px-5 border-l-0 sm:border-l">
        <div className="text-xs text-slate-400">Losses</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#FF4560]">
            {stats.losses}
          </span>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {stats.totalTrades} total
          </span>
        </div>
      </div>

      {/* Current Loss Streak */}
      <div className="px-4 py-3.5 sm:px-5">
        <div className="text-xs text-slate-400">Loss Streak</div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span
            className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums ${
              streakDanger
                ? 'text-[#FF4560]'
                : streakWarn
                ? 'text-amber-400'
                : 'text-slate-100'
            }`}
          >
            {stats.consecutiveLosses}{' '}
            <span className="text-sm font-normal text-slate-500">/ {maxConsecutiveLosses}</span>
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full bg-white/[0.06] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              streakDanger ? 'bg-[#FF4560]' : streakWarn ? 'bg-amber-400' : 'bg-slate-400'
            }`}
            style={{ width: `${streakRatio * 100}%` }}
          />
        </div>
      </div>
    </section>
  );
}
