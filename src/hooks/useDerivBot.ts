import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_APP_ID,
  DEFAULT_RISK_CONFIG,
  DEFAULT_STAKE,
  DEFAULT_STRATEGY_CONFIG,
  MAX_STAKE,
  MIN_STAKE,
  getMarketBySymbol,
} from '../constants/markets';
import {
  DerivWebSocketClient,
  resolveWsUrl,
  runDerivPingTest,
} from '../services/derivClient';
import { smaCrossoverStrategy } from '../strategies/smaCrossover';
import type { StrategyEvaluation } from '../strategies/types';
import type {
  AccountMode,
  ActiveContract,
  ActivityEntry,
  ActivityLevel,
  ConnectionState,
  DerivAccount,
  MarketSymbol,
  PingTestStatus,
  RiskConfig,
  SessionStats,
  StopAlert,
  StrategyConfig,
  TickPoint,
  TradeDirection,
  TradeDuration,
  TradeRecord,
  WsEndpointPreset,
} from '../types/trading';

const MAX_TICKS_BUFFER = 160;
const MAX_ACTIVITY_ENTRIES = 120;

interface PendingOrderMeta {
  symbol: MarketSymbol;
  direction: TradeDirection;
  stake: number;
  duration: TradeDuration;
  fastSma: number | null;
  slowSma: number | null;
  currency: string;
}

export function useDerivBot() {
  const clientRef = useRef<DerivWebSocketClient | null>(null);

  // Connection & Account (token stays strictly in browser memory for security)
  const [apiToken, setApiToken] = useState('');
  const [appId, setAppId] = useState(DEFAULT_APP_ID);
  const [wsEndpoint, setWsEndpoint] = useState<WsEndpointPreset>('derivws_app_id');
  const [pingStatus, setPingStatus] = useState<PingTestStatus>('idle');
  const [pingMessage, setPingMessage] = useState<string | null>(null);
  const [accountMode, setAccountMode] = useState<AccountMode>('DEMO');
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [account, setAccount] = useState<DerivAccount | null>(null);

  // Market & Trade Controls
  const [symbol, setSymbol] = useState<MarketSymbol>('R_100');
  const [duration, setDuration] = useState<TradeDuration>(15);
  const [stake, setStake] = useState<number>(DEFAULT_STAKE);
  const [pipSize, setPipSize] = useState<number>(2);

  // Strategy & Risk Config
  const [strategyConfig, setStrategyConfig] = useState<StrategyConfig>(DEFAULT_STRATEGY_CONFIG);
  const [riskConfig, setRiskConfig] = useState<RiskConfig>(DEFAULT_RISK_CONFIG);

  // Bot Runtime State
  const [isBotRunning, setIsBotRunning] = useState(false);
  const [stopAlert, setStopAlert] = useState<StopAlert | null>(null);
  const [ticks, setTicks] = useState<TickPoint[]>([]);
  const [activeContract, setActiveContract] = useState<ActiveContract | null>(null);
  const [isOrderInFlight, setIsOrderInFlight] = useState(false);
  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);

  // Mutable refs so WebSocket callbacks always read latest state without stale closures
  const apiTokenRef = useRef(apiToken);
  const accountModeRef = useRef(accountMode);
  const accountRef = useRef(account);
  const symbolRef = useRef(symbol);
  const durationRef = useRef(duration);
  const stakeRef = useRef(stake);
  const strategyConfigRef = useRef(strategyConfig);
  const riskConfigRef = useRef(riskConfig);
  const isBotRunningRef = useRef(isBotRunning);
  const ticksRef = useRef<TickPoint[]>(ticks);
  const activeContractRef = useRef<ActiveContract | null>(activeContract);
  const orderInFlightRef = useRef<boolean>(false);
  const pendingOrderMetaRef = useRef<PendingOrderMeta | null>(null);
  const settledContractIdsRef = useRef<Set<number>>(new Set());
  const sessionStatsRef = useRef({
    totalPL: 0,
    wins: 0,
    losses: 0,
    consecutiveLosses: 0,
  });

  // Sync refs
  useEffect(() => {
    apiTokenRef.current = apiToken;
  }, [apiToken]);
  useEffect(() => {
    accountModeRef.current = accountMode;
  }, [accountMode]);
  useEffect(() => {
    accountRef.current = account;
  }, [account]);
  useEffect(() => {
    symbolRef.current = symbol;
  }, [symbol]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    stakeRef.current = stake;
  }, [stake]);
  useEffect(() => {
    strategyConfigRef.current = strategyConfig;
  }, [strategyConfig]);
  useEffect(() => {
    riskConfigRef.current = riskConfig;
  }, [riskConfig]);
  useEffect(() => {
    isBotRunningRef.current = isBotRunning;
  }, [isBotRunning]);
  useEffect(() => {
    activeContractRef.current = activeContract;
  }, [activeContract]);

  const appendActivity = useCallback((level: ActivityLevel, message: string) => {
    const entry: ActivityEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      level,
      message,
    };
    setActivityLog((prev) => [entry, ...prev].slice(0, MAX_ACTIVITY_ENTRIES));
  }, []);

  const stopBot = useCallback(
    (alert?: Omit<StopAlert, 'timestamp'>, logMessage?: string) => {
      isBotRunningRef.current = false;
      setIsBotRunning(false);
      if (alert) {
        setStopAlert({ ...alert, timestamp: Date.now() });
        appendActivity('warning', `${alert.title}: ${alert.detail}`);
      } else if (logMessage) {
        appendActivity('info', logMessage);
      } else {
        appendActivity('info', 'Auto-trading stopped manually.');
      }
    },
    [appendActivity]
  );

  // Derived session statistics
  const sessionStats: SessionStats = useMemo(() => {
    const totalTrades = trades.length;
    const wins = trades.filter((t) => t.result === 'WIN').length;
    const losses = trades.filter((t) => t.result === 'LOSS').length;
    const totalPL = trades.reduce((acc, t) => acc + t.profit, 0);

    // Compute current loss streak from most recent trade (trades array is newest-first)
    let consecutiveLosses = 0;
    for (const trade of trades) {
      if (trade.result === 'LOSS') {
        consecutiveLosses++;
      } else {
        break;
      }
    }

    return {
      totalPL,
      wins,
      losses,
      consecutiveLosses,
      totalTrades,
      winRate: totalTrades > 0 ? (wins / totalTrades) * 100 : 0,
    };
  }, [trades]);

  useEffect(() => {
    sessionStatsRef.current = {
      totalPL: sessionStats.totalPL,
      wins: sessionStats.wins,
      losses: sessionStats.losses,
      consecutiveLosses: sessionStats.consecutiveLosses,
    };
  }, [sessionStats]);

  // Derived strategy evaluation on current tick buffer
  const strategyEval: StrategyEvaluation = useMemo(() => {
    return smaCrossoverStrategy.evaluate(ticks, {
      fastPeriod: strategyConfig.fastPeriod,
      slowPeriod: strategyConfig.slowPeriod,
    });
  }, [ticks, strategyConfig.fastPeriod, strategyConfig.slowPeriod]);

  // Detect account mode mismatch (user toggled DEMO vs REAL but token is the opposite)
  const isAccountMismatch = useMemo(() => {
    if (!account) return false;
    if (accountMode === 'DEMO' && !account.isVirtual) return true;
    if (accountMode === 'REAL' && account.isVirtual) return true;
    return false;
  }, [account, accountMode]);

  // Helper to execute an automatic Rise/Fall trade safely (prevents overlap)
  const executeAutoTrade = useCallback(
    (direction: TradeDirection, fastSma: number | null, slowSma: number | null) => {
      const client = clientRef.current;
      const acct = accountRef.current;

      if (!client || !client.isOpen || !acct) {
        return;
      }

      if (orderInFlightRef.current || activeContractRef.current) {
        appendActivity(
          'info',
          `Skipped ${direction === 'CALL' ? 'RISE' : 'FALL'} crossover signal — active trade still open.`
        );
        return;
      }

      const mode = accountModeRef.current;
      if ((mode === 'DEMO' && !acct.isVirtual) || (mode === 'REAL' && acct.isVirtual)) {
        stopBot({
          reason: 'ACCOUNT_MISMATCH',
          title: 'Account Mode Mismatch',
          detail: `Selected mode is ${mode}, but your connected token belongs to a ${
            acct.isVirtual ? 'DEMO' : 'REAL'
          } account. Switch mode or reconnect with a matching token.`,
        });
        return;
      }

      const tradeStake = Math.min(MAX_STAKE, Math.max(MIN_STAKE, Number(stakeRef.current)));
      if (tradeStake > acct.balance) {
        stopBot({
          reason: 'ERROR',
          title: 'Insufficient Balance',
          detail: `Required stake (${tradeStake.toFixed(2)} ${acct.currency}) exceeds available balance (${acct.balance.toFixed(2)} ${acct.currency}).`,
        });
        return;
      }

      const currentSymbol = symbolRef.current;
      const currentDuration = durationRef.current;

      orderInFlightRef.current = true;
      setIsOrderInFlight(true);
      pendingOrderMetaRef.current = {
        symbol: currentSymbol,
        direction,
        stake: tradeStake,
        duration: currentDuration,
        fastSma,
        slowSma,
        currency: acct.currency || 'USD',
      };

      const label = direction === 'CALL' ? 'RISE (CALL)' : 'FALL (PUT)';
      appendActivity(
        'signal',
        `SMA crossover triggered ${label} on ${currentSymbol} · Stake $${tradeStake.toFixed(2)} · ${currentDuration}s`
      );

      const reqId = client.buyRiseFall({
        symbol: currentSymbol,
        direction,
        amount: tradeStake,
        duration: currentDuration,
        currency: acct.currency || 'USD',
      });

      if (reqId === null) {
        orderInFlightRef.current = false;
        setIsOrderInFlight(false);
        pendingOrderMetaRef.current = null;
        appendActivity('error', 'Failed to send buy request — WebSocket is not open.');
      }
    },
    [appendActivity, stopBot]
  );

  // Settle a completed contract, update stats, and evaluate Risk Management stops
  const handleContractSettled = useCallback(
    (contract: {
      contract_id: number;
      status: string;
      profit: number;
      buy_price: number;
      entry_spot?: number;
      entry_tick?: number;
      exit_tick?: number;
      current_spot?: number;
      currency?: string;
    }) => {
      if (settledContractIdsRef.current.has(contract.contract_id)) {
        return;
      }
      settledContractIdsRef.current.add(contract.contract_id);

      clientRef.current?.forgetContract(contract.contract_id);

      const active = activeContractRef.current;
      const meta = pendingOrderMetaRef.current;
      const profit = Number(contract.profit ?? 0);
      const isWin = contract.status === 'won' || profit > 0;
      const result: 'WIN' | 'LOSS' = isWin ? 'WIN' : 'LOSS';
      const stakeValue = active?.stake ?? Number(contract.buy_price ?? meta?.stake ?? 0);
      const tradeSymbol = active?.symbol ?? meta?.symbol ?? symbolRef.current;
      const tradeDirection = active?.direction ?? meta?.direction ?? 'CALL';
      const tradeDuration = active?.duration ?? meta?.duration ?? durationRef.current;
      const currency = contract.currency ?? active?.currency ?? accountRef.current?.currency ?? 'USD';

      const record: TradeRecord = {
        id: `${contract.contract_id}-${Date.now()}`,
        contractId: contract.contract_id,
        timestamp: Date.now(),
        symbol: tradeSymbol,
        direction: tradeDirection,
        stake: stakeValue,
        duration: tradeDuration,
        entrySpot: contract.entry_spot ?? contract.entry_tick ?? active?.entrySpot ?? null,
        exitSpot: contract.exit_tick ?? contract.current_spot ?? active?.currentSpot ?? null,
        profit,
        result,
        currency,
        fastSma: meta?.fastSma ?? null,
        slowSma: meta?.slowSma ?? null,
      };

      activeContractRef.current = null;
      orderInFlightRef.current = false;
      pendingOrderMetaRef.current = null;
      setActiveContract(null);
      setIsOrderInFlight(false);
      setTrades((prev) => [record, ...prev]);

      // Update ref metrics synchronously for accurate risk checks before next render
      const prevStats = sessionStatsRef.current;
      const nextTotalPL = prevStats.totalPL + profit;
      const nextWins = prevStats.wins + (isWin ? 1 : 0);
      const nextLosses = prevStats.losses + (isWin ? 0 : 1);
      const nextStreak = isWin ? 0 : prevStats.consecutiveLosses + 1;
      sessionStatsRef.current = {
        totalPL: nextTotalPL,
        wins: nextWins,
        losses: nextLosses,
        consecutiveLosses: nextStreak,
      };

      appendActivity(
        'trade',
        `${tradeSymbol} ${tradeDirection === 'CALL' ? 'RISE' : 'FALL'} settled: ${result} (${
          profit >= 0 ? '+' : ''
        }${profit.toFixed(2)} ${currency}) · Streak ${nextStreak}/${riskConfigRef.current.maxConsecutiveLosses}`
      );

      // Risk Management checks (only if bot is running)
      if (!isBotRunningRef.current) return;

      const risk = riskConfigRef.current;

      // 1. Max Consecutive Losses Protection
      if (risk.maxConsecutiveLosses > 0 && nextStreak >= risk.maxConsecutiveLosses) {
        stopBot({
          reason: 'MAX_CONSECUTIVE_LOSSES',
          title: `Stopped: ${nextStreak} Consecutive Losses Reached`,
          detail: `Your loss streak hit the maximum limit of ${risk.maxConsecutiveLosses}. Review your parameters before manually clicking Start Auto-Trade again.`,
        });
        return;
      }

      // 2. Stop-Loss Protection
      if (risk.stopLossEnabled && risk.stopLossAmount > 0 && nextTotalPL <= -Math.abs(risk.stopLossAmount)) {
        stopBot({
          reason: 'STOP_LOSS',
          title: `Stopped: Stop-Loss Triggered (${nextTotalPL.toFixed(2)} ${currency})`,
          detail: `Session P/L dropped to or below -$${Math.abs(risk.stopLossAmount).toFixed(2)}. Trading halted automatically to protect your balance.`,
        });
        return;
      }

      // 3. Take-Profit Target (when not UNLIMITED)
      if (risk.takeProfitEnabled && risk.takeProfitAmount > 0 && nextTotalPL >= risk.takeProfitAmount) {
        stopBot({
          reason: 'TAKE_PROFIT',
          title: `Stopped: Take-Profit Target Hit (+${nextTotalPL.toFixed(2)} ${currency})`,
          detail: `Session P/L reached your fixed target of +$${risk.takeProfitAmount.toFixed(2)}. Click Start Auto-Trade to run another session.`,
        });
      }
    },
    [appendActivity, stopBot]
  );

  // Initialize WebSocket client once
  useEffect(() => {
    const client = new DerivWebSocketClient();
    clientRef.current = client;

    client.setHandlers({
      onAttempting: (url, attemptIndex, totalAttempts) => {
        appendActivity(
          'info',
          `Connecting (${attemptIndex}/${totalAttempts}) to ${url}...`
        );
      },
      onFallback: (failedUrl, nextUrl, detail) => {
        appendActivity(
          'warning',
          `Primary endpoint failed (${failedUrl}: ${detail}). Retrying fallback ${nextUrl}...`
        );
      },
      onOpen: (url) => {
        setConnectionState('authorizing');
        setConnectionError(null);
        appendActivity('info', `WebSocket connected to ${url}. Authorizing API token...`);
        client.authorize(apiTokenRef.current);
      },
      onAuthorize: (payload) => {
        const acct: DerivAccount = {
          loginid: payload.loginid,
          balance: Number(payload.balance),
          currency: payload.currency || 'USD',
          isVirtual: payload.is_virtual === 1,
          email: payload.email || '',
          fullname: payload.fullname || '',
        };
        accountRef.current = acct;
        setAccount(acct);
        setConnectionState('connected');
        setConnectionError(null);

        const acctTypeLabel = acct.isVirtual ? 'DEMO' : 'REAL';
        appendActivity(
          'info',
          `Authorized ${acctTypeLabel} account ${acct.loginid} (${acct.balance.toFixed(2)} ${acct.currency}).`
        );

        // Flag clearly with a warning if user's token account type mismatches selected mode
        const selectedMode = accountModeRef.current;
        if ((selectedMode === 'DEMO' && !acct.isVirtual) || (selectedMode === 'REAL' && acct.isVirtual)) {
          appendActivity(
            'warning',
            `Warning: Selected mode is ${selectedMode}, but token belongs to a ${acctTypeLabel} account (${acct.loginid}).`
          );
        }

        client.subscribeBalance();
        client.subscribeTicks(symbolRef.current, 120);
      },
      onBalance: (payload) => {
        setAccount((prev) => {
          if (!prev) return prev;
          const updated = {
            ...prev,
            balance: Number(payload.balance),
            currency: payload.currency || prev.currency,
          };
          accountRef.current = updated;
          return updated;
        });
      },
      onHistory: (payload) => {
        if (typeof payload.pip_size === 'number') {
          setPipSize(payload.pip_size);
        } else {
          setPipSize(getMarketBySymbol(symbolRef.current).decimalPlaces);
        }
        const historyTicks: TickPoint[] = [];
        const len = Math.min(payload.times?.length ?? 0, payload.prices?.length ?? 0);
        for (let i = 0; i < len; i++) {
          historyTicks.push({
            epoch: Number(payload.times[i]),
            quote: Number(payload.prices[i]),
          });
        }
        const trimmed = historyTicks.slice(-MAX_TICKS_BUFFER);
        ticksRef.current = trimmed;
        setTicks(trimmed);
        appendActivity(
          'info',
          `Loaded ${trimmed.length} historical ticks for ${symbolRef.current}. Streaming live ticks...`
        );
      },
      onTick: (payload) => {
        if (payload.symbol !== symbolRef.current) return;
        if (typeof payload.pip_size === 'number') {
          setPipSize(payload.pip_size);
        }
        const nextTick: TickPoint = {
          epoch: Number(payload.epoch),
          quote: Number(payload.quote),
        };
        const updatedTicks = [...ticksRef.current, nextTick].slice(-MAX_TICKS_BUFFER);
        ticksRef.current = updatedTicks;
        setTicks(updatedTicks);

        // Evaluate strategy strictly on live incoming ticks
        if (isBotRunningRef.current) {
          const cfg = strategyConfigRef.current;
          const evaluation = smaCrossoverStrategy.evaluate(updatedTicks, {
            fastPeriod: cfg.fastPeriod,
            slowPeriod: cfg.slowPeriod,
          });
          if (evaluation.signal) {
            executeAutoTrade(evaluation.signal, evaluation.latestFast, evaluation.latestSlow);
          }
        }
      },
      onBuy: (payload) => {
        const meta = pendingOrderMetaRef.current;
        const contract: ActiveContract = {
          contractId: payload.contract_id,
          symbol: meta?.symbol ?? symbolRef.current,
          direction: meta?.direction ?? 'CALL',
          stake: Number(payload.buy_price ?? meta?.stake ?? stakeRef.current),
          duration: meta?.duration ?? durationRef.current,
          buyTime: payload.purchase_time ?? Math.floor(Date.now() / 1000),
          dateExpiry:
            (payload.start_time ?? payload.purchase_time ?? Math.floor(Date.now() / 1000)) +
            (meta?.duration ?? durationRef.current),
          entrySpot: null,
          currentSpot: null,
          currentProfit: 0,
          payout: typeof payload.payout === 'number' ? payload.payout : null,
          currency: meta?.currency ?? accountRef.current?.currency ?? 'USD',
          status: 'open',
        };
        activeContractRef.current = contract;
        orderInFlightRef.current = false;
        setActiveContract(contract);
        setIsOrderInFlight(false);

        appendActivity(
          'trade',
          `Opened contract #${payload.contract_id} (${
            contract.direction === 'CALL' ? 'RISE' : 'FALL'
          } ${contract.symbol}, $${contract.stake.toFixed(2)}, ${contract.duration}s).`
        );

        client.subscribeOpenContract(payload.contract_id);
      },
      onContractUpdate: (payload) => {
        const isSettled =
          payload.is_sold === 1 || payload.status === 'won' || payload.status === 'lost';

        if (isSettled) {
          handleContractSettled(payload);
          return;
        }

        setActiveContract((prev) => {
          if (!prev || prev.contractId !== payload.contract_id) return prev;
          const updated: ActiveContract = {
            ...prev,
            entrySpot: payload.entry_spot ?? payload.entry_tick ?? prev.entrySpot,
            currentSpot: payload.current_spot ?? prev.currentSpot,
            currentProfit: Number(payload.profit ?? prev.currentProfit),
            payout: typeof payload.payout === 'number' ? payload.payout : prev.payout,
            dateExpiry: payload.date_expiry ?? prev.dateExpiry,
            status: 'open',
          };
          activeContractRef.current = updated;
          return updated;
        });
      },
      onApiError: (error, msgType) => {
        const message = error.message || 'Unknown Deriv API error';
        const code = error.code ? ` (${error.code})` : '';
        appendActivity('error', `Deriv API Error${code}: ${message}`);

        if (msgType === 'authorize' || error.code === 'InvalidToken') {
          setConnectionState('error');
          setConnectionError(message);
          setAccount(null);
          accountRef.current = null;
          stopBot();
          return;
        }

        if (msgType === 'buy') {
          orderInFlightRef.current = false;
          pendingOrderMetaRef.current = null;
          setIsOrderInFlight(false);
          // Halt bot on fatal trading errors like insufficient balance or invalid market/token permission
          if (
            error.code === 'InsufficientBalance' ||
            error.code === 'AuthorizationRequired' ||
            error.code === 'InvalidContractProposal' ||
            error.code === 'MarketIsClosed' ||
            error.code === 'PermissionDenied'
          ) {
            stopBot({
              reason: 'ERROR',
              title: 'Auto-Trade Stopped by Deriv API',
              detail: `${message}${code}`,
            });
          }
        }
      },
      onSocketError: (info) => {
        appendActivity('error', info.message);
        setConnectionError(info.message);
      },
      onClose: (info) => {
        const reasonText = info.reason ? info.reason : 'none';
        const closeDetail = `WebSocket closed on ${info.url} (code: ${info.code}, reason: ${reasonText}, wasClean: ${info.wasClean})`;
        appendActivity('error', closeDetail);

        const wasConnected = accountRef.current !== null;
        setAccount(null);
        accountRef.current = null;
        orderInFlightRef.current = false;
        setIsOrderInFlight(false);
        activeContractRef.current = null;
        setActiveContract(null);

        if (wasConnected) {
          setConnectionState('disconnected');
          setConnectionError(closeDetail);
          if (isBotRunningRef.current) {
            stopBot({
              reason: 'ERROR',
              title: 'Connection Lost',
              detail: closeDetail,
            });
          }
        }
      },
      onAllEndpointsFailed: (summary) => {
        const fullError = `Unable to reach Deriv WebSocket endpoints. Details: ${summary}`;
        setConnectionState('error');
        setConnectionError(fullError);
        appendActivity('error', fullError);
        stopBot({
          reason: 'ERROR',
          title: 'WebSocket Connection Failed',
          detail: summary,
        });
      },
    });

    return () => {
      client.disconnect();
    };
  }, [appendActivity, executeAutoTrade, handleContractSettled, stopBot]);

  // Actions
  const connect = useCallback(() => {
    const trimmedToken = apiToken.trim();
    if (!trimmedToken) {
      setConnectionError('Enter your Deriv API token to connect.');
      setConnectionState('error');
      return;
    }
    const cleanAppId = appId.trim() || DEFAULT_APP_ID;
    const targetUrl = resolveWsUrl(wsEndpoint, cleanAppId);
    setConnectionError(null);
    setConnectionState('connecting');
    appendActivity('info', `Connecting to Deriv WebSocket (${targetUrl})...`);
    clientRef.current?.connect(cleanAppId, wsEndpoint);
  }, [apiToken, appId, wsEndpoint, appendActivity]);

  const runTestPing = useCallback(async () => {
    const cleanAppId = appId.trim() || DEFAULT_APP_ID;
    const targetUrl = resolveWsUrl(wsEndpoint, cleanAppId);
    setPingStatus('testing');
    setPingMessage(`Sending {"ping": 1} to ${targetUrl}...`);
    appendActivity('info', `Test Ping started -> ${targetUrl} (no API token required)`);

    const result = await runDerivPingTest(targetUrl, 8000);
    setPingStatus(result.ok ? 'ok' : 'error');
    setPingMessage(result.detail);
    appendActivity(result.ok ? 'info' : 'error', `Test Ping: ${result.detail}`);
  }, [appId, wsEndpoint, appendActivity]);

  const disconnect = useCallback(() => {
    if (isBotRunningRef.current) {
      stopBot(undefined, 'Auto-trading stopped on disconnect.');
    }
    clientRef.current?.disconnect();
    setConnectionState('disconnected');
    setConnectionError(null);
    setAccount(null);
    accountRef.current = null;
    setActiveContract(null);
    activeContractRef.current = null;
    orderInFlightRef.current = false;
    setIsOrderInFlight(false);
    setTicks([]);
    ticksRef.current = [];
    appendActivity('info', 'Disconnected from Deriv WebSocket API.');
  }, [appendActivity, stopBot]);

  const changeSymbol = useCallback(
    (nextSymbol: MarketSymbol) => {
      setSymbol(nextSymbol);
      symbolRef.current = nextSymbol;
      setPipSize(getMarketBySymbol(nextSymbol).decimalPlaces);
      ticksRef.current = [];
      setTicks([]);
      if (clientRef.current?.isOpen && accountRef.current) {
        appendActivity('info', `Switched market to ${getMarketBySymbol(nextSymbol).name} (${nextSymbol}).`);
        clientRef.current.subscribeTicks(nextSymbol, 120);
      }
    },
    [appendActivity]
  );

  const startBot = useCallback(() => {
    if (connectionState !== 'connected' || !accountRef.current) {
      setStopAlert({
        reason: 'ERROR',
        title: 'Not Connected',
        detail: 'Connect your Deriv API token before starting auto-trade.',
        timestamp: Date.now(),
      });
      return false;
    }

    const acct = accountRef.current;
    const mode = accountModeRef.current;
    if ((mode === 'DEMO' && !acct.isVirtual) || (mode === 'REAL' && acct.isVirtual)) {
      setStopAlert({
        reason: 'ACCOUNT_MISMATCH',
        title: 'Account Mode Mismatch',
        detail: `Switch the Mode Toggle to ${acct.isVirtual ? 'DEMO' : 'REAL'} Account to match connected account ${acct.loginid}.`,
        timestamp: Date.now(),
      });
      return false;
    }

    const { fastPeriod, slowPeriod } = strategyConfigRef.current;
    if (fastPeriod < 2 || slowPeriod <= fastPeriod) {
      setStopAlert({
        reason: 'ERROR',
        title: 'Invalid SMA Parameters',
        detail: 'Fast SMA must be at least 2 and strictly less than Slow SMA.',
        timestamp: Date.now(),
      });
      return false;
    }

    const tradeStake = Math.min(MAX_STAKE, Math.max(MIN_STAKE, Number(stakeRef.current)));
    setStake(tradeStake);
    stakeRef.current = tradeStake;

    setStopAlert(null);
    isBotRunningRef.current = true;
    setIsBotRunning(true);
    appendActivity(
      'info',
      `Auto-trade STARTED on ${symbolRef.current} · SMA(${fastPeriod}/${slowPeriod}) · Stake $${tradeStake.toFixed(
        2
      )} · ${durationRef.current}s · ${mode} account.`
    );
    return true;
  }, [appendActivity, connectionState]);

  const dismissStopAlert = useCallback(() => {
    setStopAlert(null);
  }, []);

  const clearHistory = useCallback(() => {
    setTrades([]);
    sessionStatsRef.current = { totalPL: 0, wins: 0, losses: 0, consecutiveLosses: 0 };
    appendActivity('info', 'Trade history and session counters cleared.');
  }, [appendActivity]);

  const clearActivityLog = useCallback(() => {
    setActivityLog([]);
  }, []);

  const resetSessionCounters = useCallback(() => {
    setTrades([]);
    sessionStatsRef.current = { totalPL: 0, wins: 0, losses: 0, consecutiveLosses: 0 };
    setStopAlert(null);
  }, []);

  return {
    // Connection state & credentials
    apiToken,
    setApiToken,
    appId,
    setAppId,
    wsEndpoint,
    setWsEndpoint,
    pingStatus,
    pingMessage,
    runTestPing,
    accountMode,
    setAccountMode,
    connectionState,
    connectionError,
    account,
    isAccountMismatch,
    connect,
    disconnect,

    // Market & Trade config
    symbol,
    changeSymbol,
    duration,
    setDuration,
    stake,
    setStake,
    pipSize,

    // Strategy & Risk config
    strategyConfig,
    setStrategyConfig,
    riskConfig,
    setRiskConfig,

    // Runtime & Telemetry
    isBotRunning,
    startBot,
    stopBot,
    stopAlert,
    dismissStopAlert,
    ticks,
    strategyEval,
    activeContract,
    isOrderInFlight,
    trades,
    sessionStats,
    activityLog,
    clearHistory,
    clearActivityLog,
    resetSessionCounters,
  };
}
