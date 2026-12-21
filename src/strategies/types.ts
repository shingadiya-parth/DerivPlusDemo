import type { TickPoint, TradeDirection } from '../types/trading';

export interface CrossoverMarker {
  index: number;
  epoch: number;
  quote: number;
  direction: TradeDirection;
}

export interface StrategyEvaluation {
  signal: TradeDirection | null;
  fastSeries: (number | null)[];
  slowSeries: (number | null)[];
  latestFast: number | null;
  latestSlow: number | null;
  previousFast: number | null;
  previousSlow: number | null;
  spread: number | null;
  trend: 'bullish' | 'bearish' | 'neutral';
  crossovers: CrossoverMarker[];
  ready: boolean;
  reason: string;
}

export interface TradingStrategy<TParams = Record<string, number>> {
  id: string;
  name: string;
  description: string;
  evaluate: (ticks: TickPoint[], params: TParams) => StrategyEvaluation;
}
