import type { TickPoint, TradeDirection } from '../types/trading';
import type { CrossoverMarker, StrategyEvaluation, TradingStrategy } from './types';

export interface SmaCrossoverParams {
  fastPeriod: number;
  slowPeriod: number;
}

/**
 * Computes a Simple Moving Average series in O(n) using a sliding window sum.
 */
export function calculateSMA(values: number[], period: number): (number | null)[] {
  const safePeriod = Math.max(1, Math.floor(period));
  const result: (number | null)[] = new Array(values.length).fill(null);

  if (values.length < safePeriod) {
    return result;
  }

  let windowSum = 0;
  for (let i = 0; i < values.length; i++) {
    windowSum += values[i];
    if (i >= safePeriod) {
      windowSum -= values[i - safePeriod];
    }
    if (i >= safePeriod - 1) {
      result[i] = windowSum / safePeriod;
    }
  }

  return result;
}

/**
 * Modular Moving Average Crossover (SMA) Strategy Engine.
 * - Fast SMA crosses above Slow SMA -> CALL (Rise)
 * - Fast SMA crosses below Slow SMA -> PUT (Fall)
 */
export const smaCrossoverStrategy: TradingStrategy<SmaCrossoverParams> = {
  id: 'sma-crossover',
  name: 'Moving Average Crossover (SMA)',
  description:
    'Triggers CALL when the fast simple moving average crosses above the slow average, and PUT when it crosses below.',
  evaluate(ticks: TickPoint[], params: SmaCrossoverParams): StrategyEvaluation {
    const fastPeriod = Math.max(2, Math.floor(params.fastPeriod));
    const slowPeriod = Math.max(fastPeriod + 1, Math.floor(params.slowPeriod));

    const quotes = ticks.map((t) => t.quote);
    const fastSeries = calculateSMA(quotes, fastPeriod);
    const slowSeries = calculateSMA(quotes, slowPeriod);

    const crossovers: CrossoverMarker[] = [];
    for (let i = 1; i < ticks.length; i++) {
      const pf = fastSeries[i - 1];
      const ps = slowSeries[i - 1];
      const cf = fastSeries[i];
      const cs = slowSeries[i];
      if (pf === null || ps === null || cf === null || cs === null) continue;

      if (pf <= ps && cf > cs) {
        crossovers.push({
          index: i,
          epoch: ticks[i].epoch,
          quote: ticks[i].quote,
          direction: 'CALL',
        });
      } else if (pf >= ps && cf < cs) {
        crossovers.push({
          index: i,
          epoch: ticks[i].epoch,
          quote: ticks[i].quote,
          direction: 'PUT',
        });
      }
    }

    const lastIdx = ticks.length - 1;
    if (lastIdx < slowPeriod) {
      return {
        signal: null,
        fastSeries,
        slowSeries,
        latestFast: lastIdx >= 0 ? fastSeries[lastIdx] : null,
        latestSlow: null,
        previousFast: null,
        previousSlow: null,
        spread: null,
        trend: 'neutral',
        crossovers,
        ready: false,
        reason: `Collecting ticks (${ticks.length}/${slowPeriod + 1} needed)`,
      };
    }

    const latestFast = fastSeries[lastIdx];
    const latestSlow = slowSeries[lastIdx];
    const previousFast = fastSeries[lastIdx - 1];
    const previousSlow = slowSeries[lastIdx - 1];

    if (
      latestFast === null ||
      latestSlow === null ||
      previousFast === null ||
      previousSlow === null
    ) {
      return {
        signal: null,
        fastSeries,
        slowSeries,
        latestFast,
        latestSlow,
        previousFast,
        previousSlow,
        spread: null,
        trend: 'neutral',
        crossovers,
        ready: false,
        reason: 'Warming up moving averages',
      };
    }

    let signal: TradeDirection | null = null;
    if (previousFast <= previousSlow && latestFast > latestSlow) {
      signal = 'CALL';
    } else if (previousFast >= previousSlow && latestFast < latestSlow) {
      signal = 'PUT';
    }

    const spread = latestFast - latestSlow;
    const trend: 'bullish' | 'bearish' | 'neutral' =
      spread > 0 ? 'bullish' : spread < 0 ? 'bearish' : 'neutral';

    const reason =
      signal === 'CALL'
        ? `Bullish crossover: SMA(${fastPeriod}) crossed above SMA(${slowPeriod})`
        : signal === 'PUT'
        ? `Bearish crossover: SMA(${fastPeriod}) crossed below SMA(${slowPeriod})`
        : trend === 'bullish'
        ? `Fast SMA above Slow SMA — watching for reversal`
        : trend === 'bearish'
        ? `Fast SMA below Slow SMA — watching for reversal`
        : `Moving averages aligned — awaiting crossover`;

    return {
      signal,
      fastSeries,
      slowSeries,
      latestFast,
      latestSlow,
      previousFast,
      previousSlow,
      spread,
      trend,
      crossovers,
      ready: true,
      reason,
    };
  },
};
