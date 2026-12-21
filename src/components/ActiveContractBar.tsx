import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Loader2 } from 'lucide-react';
import type { ActiveContract } from '../types/trading';

interface ActiveContractBarProps {
  contract: ActiveContract | null;
  isOrderInFlight: boolean;
  pipSize: number;
}

export function ActiveContractBar({ contract, isOrderInFlight, pipSize }: ActiveContractBarProps) {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (!contract) return;
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [contract]);

  if (isOrderInFlight && !contract) {
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0F141C] border border-sky-500/30 text-sm">
        <div className="flex items-center gap-2.5 text-sky-300">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          <span className="font-medium">Executing Rise/Fall order on Deriv...</span>
        </div>
        <span className="text-xs text-slate-400 font-mono">Waiting for fill</span>
      </div>
    );
  }

  if (!contract) return null;

  const isRise = contract.direction === 'CALL';
  const remaining = Math.max(0, contract.dateExpiry - nowSec);
  const progress = Math.min(
    100,
    Math.max(0, ((contract.duration - remaining) / contract.duration) * 100)
  );
  const profitPositive = contract.currentProfit > 0;
  const profitNegative = contract.currentProfit < 0;

  return (
    <div
      className={`rounded-xl bg-[#0F141C] border px-4 py-3.5 ${
        isRise ? 'border-[#10E587]/35' : 'border-[#FF4560]/35'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1 text-sm font-semibold ${
              isRise ? 'text-[#10E587]' : 'text-[#FF4560]'
            }`}
          >
            {isRise ? (
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
            )}
            {isRise ? 'RISE (CALL)' : 'FALL (PUT)'}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-sm text-slate-200">{contract.symbol}</span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs text-slate-400 hidden sm:inline tabular-nums">
            Stake {contract.stake.toFixed(2)} {contract.currency}
          </span>
        </div>

        <div className="flex items-center gap-5 font-mono text-xs sm:text-sm tabular-nums">
          {contract.entrySpot !== null && (
            <div>
              <span className="text-slate-500 mr-1.5">Entry</span>
              <span className="text-slate-200">{contract.entrySpot.toFixed(pipSize)}</span>
            </div>
          )}
          {contract.currentSpot !== null && (
            <div>
              <span className="text-slate-500 mr-1.5">Spot</span>
              <span className="text-slate-100">{contract.currentSpot.toFixed(pipSize)}</span>
            </div>
          )}
          <div>
            <span className="text-slate-500 mr-1.5">Est. P/L</span>
            <span
              className={`font-semibold ${
                profitPositive
                  ? 'text-[#10E587]'
                  : profitNegative
                  ? 'text-[#FF4560]'
                  : 'text-slate-200'
              }`}
            >
              {profitPositive ? '+' : ''}
              {contract.currentProfit.toFixed(2)} {contract.currency}
            </span>
          </div>
          <div className="text-slate-200 font-semibold min-w-[36px] text-right">
            {remaining}s
          </div>
        </div>
      </div>

      <div className="mt-2.5 h-1 w-full bg-white/[0.06] rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${isRise ? 'bg-[#10E587]' : 'bg-[#FF4560]'}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
