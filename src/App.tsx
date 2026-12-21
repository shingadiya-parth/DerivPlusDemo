import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Play,
  Square,
  X,
} from 'lucide-react';
import { ActiveContractBar } from './components/ActiveContractBar';
import { ConnectionPanel } from './components/ConnectionPanel';
import { ControlsPanel } from './components/ControlsPanel';
import { Header } from './components/Header';
import { LiveTickChart } from './components/LiveTickChart';
import { StatsStrip } from './components/StatsStrip';
import { TradeLogPanel } from './components/TradeLogPanel';
import { useDerivBot } from './hooks/useDerivBot';

export default function App() {
  const bot = useDerivBot();
  const [showConnectionPanel, setShowConnectionPanel] = useState(true);
  const [showRealConfirmModal, setShowRealConfirmModal] = useState(false);

  const isConnected = bot.connectionState === 'connected' && bot.account !== null;
  const currency = bot.account?.currency ?? 'USD';

  const handleToggleBot = () => {
    if (bot.isBotRunning) {
      bot.stopBot();
      return;
    }

    if (!isConnected) {
      setShowConnectionPanel(true);
      bot.startBot(); // Surfaces clear "Not Connected" alert banner
      return;
    }

    if (bot.accountMode === 'REAL' && !bot.isAccountMismatch) {
      setShowRealConfirmModal(true);
      return;
    }

    bot.startBot();
  };

  const confirmRealStart = () => {
    setShowRealConfirmModal(false);
    bot.startBot();
  };

  const alertStyles =
    bot.stopAlert?.reason === 'TAKE_PROFIT'
      ? {
          box: 'bg-[#10E587]/10 border-[#10E587]/35 text-[#8BFFCA]',
          icon: <CheckCircle2 className="w-5 h-5 text-[#10E587] shrink-0 mt-0.5" aria-hidden="true" />,
        }
      : bot.stopAlert?.reason === 'MAX_CONSECUTIVE_LOSSES' ||
        bot.stopAlert?.reason === 'STOP_LOSS'
      ? {
          box: 'bg-[#FF4560]/12 border-[#FF4560]/40 text-[#FF99A8]',
          icon: <AlertOctagon className="w-5 h-5 text-[#FF4560] shrink-0 mt-0.5" aria-hidden="true" />,
        }
      : {
          box: 'bg-amber-500/10 border-amber-500/35 text-amber-200',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />,
        };

  return (
    <div id="top" className="min-h-screen bg-[#080B10] text-slate-100 pb-20 lg:pb-10">
      <Header
        connectionState={bot.connectionState}
        account={bot.account}
        accountMode={bot.accountMode}
        showConnectionPanel={showConnectionPanel}
        onToggleConnectionPanel={() => setShowConnectionPanel((prev) => !prev)}
      />

      {/* Real Account Warning Strip */}
      {bot.accountMode === 'REAL' && (
        <div className="bg-[#FF4560]/12 border-b border-[#FF4560]/30">
          <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-2 flex items-center justify-center gap-2 text-xs font-medium text-[#FF8A9B]">
            <AlertTriangle className="w-3.5 h-3.5 text-[#FF4560] shrink-0" aria-hidden="true" />
            <span>
              REAL Account Mode — Automated orders execute with live funds on Deriv.
            </span>
          </div>
        </div>
      )}

      <main className="max-w-[1440px] mx-auto px-4 lg:px-6 pt-4 lg:pt-6 space-y-4 lg:space-y-5">
        {/* Stop-Loss / Max Consecutive Losses / Take-Profit / Error Banner */}
        {bot.stopAlert && (
          <div
            role="alert"
            className={`rounded-xl border px-4 py-3.5 flex items-start justify-between gap-3 ${alertStyles.box}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              {alertStyles.icon}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-100">{bot.stopAlert.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90 break-words font-mono">{bot.stopAlert.detail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={bot.dismissStopAlert}
              aria-label="Dismiss alert"
              className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Mobile Balance Row (shown on narrow screens when connected) */}
        {isConnected && bot.account && (
          <div className="sm:hidden flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#0F141C] border border-white/[0.07] text-xs">
            <span
              className={
                bot.account.isVirtual
                  ? 'text-sky-400 font-semibold'
                  : 'text-[#FF4560] font-semibold'
              }
            >
              {bot.account.isVirtual ? 'DEMO' : 'REAL'} · {bot.account.loginid}
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {bot.account.balance.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              {bot.account.currency}
            </span>
          </div>
        )}

        {/* Responsive 12-Column Trading Terminal Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* Primary Viewport: Stats, Chart, Active Position, Live Logs */}
          <div className="lg:col-span-8 space-y-4 lg:space-y-5 order-2 lg:order-1">
            <StatsStrip
              stats={bot.sessionStats}
              maxConsecutiveLosses={bot.riskConfig.maxConsecutiveLosses}
              currency={currency}
            />

            <LiveTickChart
              ticks={bot.ticks}
              evaluation={bot.strategyEval}
              symbol={bot.symbol}
              pipSize={bot.pipSize}
              fastPeriod={bot.strategyConfig.fastPeriod}
              slowPeriod={bot.strategyConfig.slowPeriod}
              activeContract={bot.activeContract}
              connectionState={bot.connectionState}
              isBotRunning={bot.isBotRunning}
            />

            <ActiveContractBar
              contract={bot.activeContract}
              isOrderInFlight={bot.isOrderInFlight}
              pipSize={bot.pipSize}
            />

            <TradeLogPanel
              trades={bot.trades}
              activityLog={bot.activityLog}
              onClearHistory={bot.clearHistory}
              onClearActivityLog={bot.clearActivityLog}
            />
          </div>

          {/* Right Rail: Start/Stop Control, Connection, Trade & Risk Parameters */}
          <div className="lg:col-span-4 space-y-4 order-1 lg:order-2">
            {/* Prominent Desktop & Inline Start/Stop Control */}
            <div className="bg-[#0F141C] border border-white/[0.07] rounded-xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-slate-400">Auto-Trade Engine</span>
                <span
                  className={`text-xs font-semibold ${
                    bot.isBotRunning ? 'text-[#10E587]' : 'text-slate-400'
                  }`}
                >
                  {bot.isBotRunning
                    ? bot.activeContract
                      ? 'Waiting for settlement'
                      : 'Watching crossovers'
                    : 'Stopped'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleBot}
                className={`w-full min-h-[52px] px-5 py-3 rounded-xl text-sm font-display font-semibold tracking-wide flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] cursor-pointer ${
                  bot.isBotRunning
                    ? 'bg-[#FF4560] hover:bg-[#FF5B73] text-white'
                    : 'bg-[#10E587] hover:bg-[#2BF098] text-[#080B10]'
                }`}
              >
                {bot.isBotRunning ? (
                  <>
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>STOP BOT</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>START AUTO-TRADE</span>
                  </>
                )}
              </button>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                <span>
                  {bot.symbol} · {bot.duration}s · ${bot.stake.toFixed(2)}
                </span>
                <span>
                  SL: {bot.riskConfig.stopLossEnabled ? `-$${bot.riskConfig.stopLossAmount}` : 'Off'} · TP:{' '}
                  {bot.riskConfig.takeProfitEnabled ? `+$${bot.riskConfig.takeProfitAmount}` : 'UNLIMITED'}
                </span>
              </div>
            </div>

            {/* Connection Panel (collapsible once connected) */}
            {(showConnectionPanel || !isConnected) && (
              <ConnectionPanel
                apiToken={bot.apiToken}
                onApiTokenChange={bot.setApiToken}
                appId={bot.appId}
                onAppIdChange={bot.setAppId}
                wsEndpoint={bot.wsEndpoint}
                onWsEndpointChange={bot.setWsEndpoint}
                pingStatus={bot.pingStatus}
                pingMessage={bot.pingMessage}
                onTestPing={bot.runTestPing}
                accountMode={bot.accountMode}
                onAccountModeChange={bot.setAccountMode}
                connectionState={bot.connectionState}
                connectionError={bot.connectionError}
                account={bot.account}
                isAccountMismatch={bot.isAccountMismatch}
                onConnect={bot.connect}
                onDisconnect={bot.disconnect}
                isBotRunning={bot.isBotRunning}
              />
            )}

            <ControlsPanel
              symbol={bot.symbol}
              onSymbolChange={bot.changeSymbol}
              duration={bot.duration}
              onDurationChange={bot.setDuration}
              stake={bot.stake}
              onStakeChange={bot.setStake}
              strategyConfig={bot.strategyConfig}
              onStrategyConfigChange={bot.setStrategyConfig}
              riskConfig={bot.riskConfig}
              onRiskConfigChange={bot.setRiskConfig}
              isBotRunning={bot.isBotRunning}
              currency={currency}
            />
          </div>
        </div>
      </main>

      {/* Sticky Mobile Bottom Action Bar (<= 15% mobile height) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#080B10]/95 backdrop-blur-md border-t border-white/[0.08] px-4 pt-2.5 pb-safe">
        <button
          type="button"
          onClick={handleToggleBot}
          className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-display font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer ${
            bot.isBotRunning
              ? 'bg-[#FF4560] hover:bg-[#FF5B73] text-white'
              : 'bg-[#10E587] hover:bg-[#2BF098] text-[#080B10]'
          }`}
        >
          {bot.isBotRunning ? (
            <>
              <Square className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>STOP BOT</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>START AUTO-TRADE</span>
            </>
          )}
        </button>
      </div>

      {/* Real Account Start Confirmation Modal */}
      {showRealConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="real-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#0F141C] border border-[#FF4560]/40 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="w-5 h-5 text-[#FF4560] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h2
                  id="real-confirm-title"
                  className="font-display text-lg font-semibold text-slate-100"
                >
                  Confirm Real-Money Auto-Trade
                </h2>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  You are starting automatic Rise/Fall trades on your <strong className="text-[#FF6B81]">REAL</strong> Deriv account{' '}
                  <span className="font-mono text-slate-200">{bot.account?.loginid}</span>.
                </p>
              </div>
            </div>

            <div className="mt-4 py-3 border-y border-white/[0.07] space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Market / Duration</span>
                <span className="text-slate-100">
                  {bot.symbol} · {bot.duration}s
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Stake per Trade</span>
                <span className="text-slate-100">
                  ${bot.stake.toFixed(2)} {currency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Max Consecutive Losses</span>
                <span className="text-slate-100">{bot.riskConfig.maxConsecutiveLosses}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Stop-Loss</span>
                <span className={bot.riskConfig.stopLossEnabled ? 'text-[#FF6B81]' : 'text-amber-300'}>
                  {bot.riskConfig.stopLossEnabled
                    ? `-$${bot.riskConfig.stopLossAmount.toFixed(2)}`
                    : 'Disabled'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Take-Profit</span>
                <span className="text-[#10E587]">
                  {bot.riskConfig.takeProfitEnabled
                    ? `+$${bot.riskConfig.takeProfitAmount.toFixed(2)}`
                    : 'UNLIMITED'}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowRealConfirmModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#151C27] hover:bg-[#1E2736] border border-white/10 text-sm font-medium text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRealStart}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#FF4560] hover:bg-[#FF5B73] text-sm font-semibold text-white cursor-pointer"
              >
                Start Real Bot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
