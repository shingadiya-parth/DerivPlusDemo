import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Download, Trash2 } from 'lucide-react';
import type { ActivityEntry, TradeRecord } from '../types/trading';

interface TradeLogPanelProps {
  trades: TradeRecord[];
  activityLog: ActivityEntry[];
  onClearHistory: () => void;
  onClearActivityLog: () => void;
}

export function TradeLogPanel({
  trades,
  activityLog,
  onClearHistory,
  onClearActivityLog,
}: TradeLogPanelProps) {
  const [activeTab, setActiveTab] = useState<'trades' | 'activity'>('trades');

  const exportCsv = () => {
    if (trades.length === 0) return;
    const headers = [
      'Timestamp',
      'Contract ID',
      'Asset',
      'Direction',
      'Stake',
      'Duration (s)',
      'Result',
      'Profit/Loss',
      'Currency',
    ];
    const rows = trades.map((t) => [
      new Date(t.timestamp).toISOString(),
      t.contractId,
      t.symbol,
      t.direction === 'CALL' ? 'RISE' : 'FALL',
      t.stake.toFixed(2),
      t.duration,
      t.result,
      t.profit.toFixed(2),
      t.currency,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deriv-pulse-trades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (ms: number) =>
    new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

  return (
    <section
      aria-label="Live trade history and activity logs"
      className="bg-[#0F141C] border border-white/[0.07] rounded-xl overflow-hidden"
    >
      {/* Tab bar + actions */}
      <div className="px-4 py-2.5 sm:px-5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#080B10] border border-white/[0.06] rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('trades')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'trades'
                ? 'bg-[#151C27] text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Trade History ({trades.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'activity'
                ? 'bg-[#151C27] text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Activity Log ({activityLog.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'trades' && trades.length > 0 && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100 bg-[#151C27] hover:bg-[#1C2534] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear trade history"
                className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs text-slate-400 hover:text-[#FF6B81] bg-[#151C27] hover:bg-[#1C2534] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </>
          )}
          {activeTab === 'activity' && activityLog.length > 0 && (
            <button
              type="button"
              onClick={onClearActivityLog}
              aria-label="Clear activity log"
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200 bg-[#151C27] hover:bg-[#1C2534] border border-white/[0.08] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {activeTab === 'trades' ? (
        trades.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-300">No trades executed yet</p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Once connected and started, every settled Rise/Fall contract will appear here with profit, loss, and timestamp.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0F141C] border-b border-white/[0.06] text-[11px] font-medium text-slate-400">
                <tr>
                  <th className="py-2.5 px-4 whitespace-nowrap">Time</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Asset</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Direction</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Stake</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Duration</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04] text-xs sm:text-sm">
                {trades.map((trade) => {
                  const isRise = trade.direction === 'CALL';
                  const isWin = trade.result === 'WIN';
                  return (
                    <tr
                      key={trade.id}
                      className="hover:bg-white/[0.02] transition-colors h-[44px]"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {formatTime(trade.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-200 whitespace-nowrap">
                        {trade.symbol}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isRise ? 'text-[#10E587]' : 'text-[#FF4560]'
                          }`}
                        >
                          {isRise ? (
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {isRise ? 'RISE' : 'FALL'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                        ${trade.stake.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {trade.duration}s
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        <span className={isWin ? 'text-[#10E587]' : 'text-[#FF4560]'}>
                          {isWin ? 'WIN' : 'LOSS'} · {trade.profit >= 0 ? '+' : ''}
                          {trade.profit.toFixed(2)} {trade.currency}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : activityLog.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-300">Activity log is empty</p>
          <p className="mt-1 text-xs text-slate-500">
            WebSocket events, crossover signals, and risk triggers will stream here.
          </p>
        </div>
      ) : (
        <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.04]">
          {activityLog.map((entry) => {
            const colorClass =
              entry.level === 'error'
                ? 'text-[#FF6B81]'
                : entry.level === 'warning'
                ? 'text-amber-300'
                : entry.level === 'signal'
                ? 'text-sky-300'
                : entry.level === 'trade'
                ? 'text-[#10E587]'
                : 'text-slate-300';

            return (
              <div
                key={entry.id}
                className="px-4 py-2.5 sm:px-5 flex items-baseline gap-3 text-xs leading-relaxed"
              >
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {formatTime(entry.timestamp)}
                </span>
                <span className={`${colorClass} min-w-0 break-words`}>{entry.message}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
