export type AccountMode = 'DEMO' | 'REAL';

export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'authorizing'
  | 'connected'
  | 'error';

export type WsEndpointPreset =
  | 'derivws_app_id'
  | 'binaryws_app_id'
  | 'derivws_no_app_id';

export type PingTestStatus = 'idle' | 'testing' | 'ok' | 'error';

export type MarketSymbol = 'R_10' | 'R_25' | 'R_50' | 'R_75' | 'R_100' | '1HZ75V';

export type TradeDuration = 15 | 30 | 60;

export type TradeDirection = 'CALL' | 'PUT';

export interface MarketOption {
  symbol: MarketSymbol;
  name: string;
  shortName: string;
  tickIntervalLabel: string;
  decimalPlaces: number;
}

export interface DerivAccount {
  loginid: string;
  balance: number;
  currency: string;
  isVirtual: boolean;
  email: string;
  fullname: string;
}

export interface TickPoint {
  epoch: number;
  quote: number;
}

export interface RiskConfig {
  maxConsecutiveLosses: number;
  stopLossEnabled: boolean;
  stopLossAmount: number;
  takeProfitEnabled: boolean; // false = UNLIMITED
  takeProfitAmount: number;
}

export interface StrategyConfig {
  strategyId: 'sma-crossover';
  fastPeriod: number;
  slowPeriod: number;
}

export interface ActiveContract {
  contractId: number;
  symbol: MarketSymbol;
  direction: TradeDirection;
  stake: number;
  duration: TradeDuration;
  buyTime: number;
  dateExpiry: number;
  entrySpot: number | null;
  currentSpot: number | null;
  currentProfit: number;
  payout: number | null;
  currency: string;
  status: 'open' | 'won' | 'lost';
}

export interface TradeRecord {
  id: string;
  contractId: number;
  timestamp: number;
  symbol: MarketSymbol;
  direction: TradeDirection;
  stake: number;
  duration: TradeDuration;
  entrySpot: number | null;
  exitSpot: number | null;
  profit: number;
  result: 'WIN' | 'LOSS';
  currency: string;
  fastSma: number | null;
  slowSma: number | null;
}

export type ActivityLevel = 'info' | 'signal' | 'trade' | 'warning' | 'error';

export interface ActivityEntry {
  id: string;
  timestamp: number;
  level: ActivityLevel;
  message: string;
}

export interface StopAlert {
  reason: 'MAX_CONSECUTIVE_LOSSES' | 'STOP_LOSS' | 'TAKE_PROFIT' | 'ERROR' | 'ACCOUNT_MISMATCH';
  title: string;
  detail: string;
  timestamp: number;
}

export interface SessionStats {
  totalPL: number;
  wins: number;
  losses: number;
  consecutiveLosses: number;
  totalTrades: number;
  winRate: number;
}

/* Minimal typed Deriv WebSocket API response payloads */
export interface DerivError {
  code?: string;
  message?: string;
}

export interface DerivAuthorizePayload {
  loginid: string;
  balance: number;
  currency: string;
  is_virtual: number;
  email?: string;
  fullname?: string;
}

export interface DerivBalancePayload {
  balance: number;
  currency: string;
  loginid: string;
}

export interface DerivTickPayload {
  epoch: number;
  quote: number;
  symbol: string;
  pip_size?: number;
}

export interface DerivHistoryPayload {
  times: number[];
  prices: number[];
  pip_size?: number;
}

export interface DerivBuyPayload {
  contract_id: number;
  buy_price: number;
  payout: number;
  purchase_time: number;
  start_time: number;
  longcode?: string;
}

export interface DerivProposalOpenContractPayload {
  contract_id: number;
  is_sold: number;
  is_expired?: number;
  status: 'open' | 'won' | 'lost' | string;
  profit: number;
  buy_price: number;
  payout?: number;
  entry_spot?: number;
  entry_tick?: number;
  current_spot?: number;
  exit_tick?: number;
  date_expiry?: number;
  date_start?: number;
  currency?: string;
  contract_type?: string;
  underlying?: string;
}

export interface DerivMessage {
  msg_type: string;
  req_id?: number;
  error?: DerivError;
  authorize?: DerivAuthorizePayload;
  balance?: DerivBalancePayload;
  tick?: DerivTickPayload;
  history?: DerivHistoryPayload;
  buy?: DerivBuyPayload;
  proposal_open_contract?: DerivProposalOpenContractPayload;
  ping?: string;
  subscription?: { id: string };
}
