import type { MarketOption, RiskConfig, StrategyConfig, TradeDuration } from '../types/trading';

export const DEFAULT_APP_ID = '1089';

export const MARKETS: MarketOption[] = [
  {
    symbol: 'R_10',
    name: 'Volatility 10 Index',
    shortName: 'Volatility 10',
    tickIntervalLabel: '2s ticks',
    decimalPlaces: 3,
  },
  {
    symbol: 'R_25',
    name: 'Volatility 25 Index',
    shortName: 'Volatility 25',
    tickIntervalLabel: '2s ticks',
    decimalPlaces: 3,
  },
  {
    symbol: 'R_50',
    name: 'Volatility 50 Index',
    shortName: 'Volatility 50',
    tickIntervalLabel: '2s ticks',
    decimalPlaces: 4,
  },
  {
    symbol: 'R_75',
    name: 'Volatility 75 Index',
    shortName: 'Volatility 75',
    tickIntervalLabel: '2s ticks',
    decimalPlaces: 4,
  },
  {
    symbol: 'R_100',
    name: 'Volatility 100 Index',
    shortName: 'Volatility 100',
    tickIntervalLabel: '2s ticks',
    decimalPlaces: 2,
  },
  {
    symbol: '1HZ75V',
    name: 'Volatility 75 (1s) Index',
    shortName: 'Vol 75 (1s)',
    tickIntervalLabel: '1s ticks',
    decimalPlaces: 2,
  },
];

export const DURATIONS: TradeDuration[] = [15, 30, 60];

export const STAKE_PRESETS: number[] = [1, 5, 10, 25, 50, 100, 200, 500];

export const MIN_STAKE = 1;
export const MAX_STAKE = 500;
export const DEFAULT_STAKE = 1;

export const DEFAULT_RISK_CONFIG: RiskConfig = {
  maxConsecutiveLosses: 5,
  stopLossEnabled: true,
  stopLossAmount: 5,
  takeProfitEnabled: false, // UNLIMITED by default
  takeProfitAmount: 15,
};

export const DEFAULT_STRATEGY_CONFIG: StrategyConfig = {
  strategyId: 'sma-crossover',
  fastPeriod: 5,
  slowPeriod: 10,
};

export function getMarketBySymbol(symbol: string): MarketOption {
  return MARKETS.find((m) => m.symbol === symbol) ?? MARKETS[0];
}
