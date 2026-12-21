import type {
  DerivAuthorizePayload,
  DerivBalancePayload,
  DerivBuyPayload,
  DerivError,
  DerivHistoryPayload,
  DerivMessage,
  DerivProposalOpenContractPayload,
  DerivTickPayload,
  MarketSymbol,
  TradeDirection,
  TradeDuration,
} from '../types/trading';

export const DERIV_WS_ENDPOINTS = [
  'wss://ws.derivws.com/websockets/v3',
  'wss://ws.binaryws.com/websockets/v3',
] as const;

export interface DerivSocketErrorInfo {
  url: string;
  eventType: string;
  readyState: number;
  message: string;
}

export interface DerivSocketCloseInfo {
  url: string;
  code: number;
  reason: string;
  wasClean: boolean;
}

export interface DerivClientHandlers {
  onAttempting?: (url: string, attemptIndex: number, totalAttempts: number) => void;
  onFallback?: (failedUrl: string, nextUrl: string, detail: string) => void;
  onOpen?: (url: string) => void;
  onClose?: (info: DerivSocketCloseInfo) => void;
  onSocketError?: (info: DerivSocketErrorInfo) => void;
  onAllEndpointsFailed?: (summary: string) => void;
  onAuthorize?: (payload: DerivAuthorizePayload) => void;
  onBalance?: (payload: DerivBalancePayload) => void;
  onHistory?: (payload: DerivHistoryPayload) => void;
  onTick?: (payload: DerivTickPayload) => void;
  onBuy?: (payload: DerivBuyPayload) => void;
  onContractUpdate?: (payload: DerivProposalOpenContractPayload) => void;
  onApiError?: (error: DerivError, msgType: string) => void;
}

function readyStateLabel(state: number): string {
  switch (state) {
    case WebSocket.CONNECTING:
      return 'CONNECTING(0)';
    case WebSocket.OPEN:
      return 'OPEN(1)';
    case WebSocket.CLOSING:
      return 'CLOSING(2)';
    case WebSocket.CLOSED:
      return 'CLOSED(3)';
    default:
      return String(state);
  }
}

/**
 * Pure client-side WebSocket client for the official Deriv API v3.
 * Tries wss://ws.derivws.com/websockets/v3 first and falls back to
 * wss://ws.binaryws.com/websockets/v3 if the initial handshake fails.
 */
export class DerivWebSocketClient {
  private ws: WebSocket | null = null;
  private handlers: DerivClientHandlers = {};
  private reqId = 1;
  private pingTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private tickSubscriptionId: string | null = null;
  private contractSubscriptionIds: Map<number, string> = new Map();
  private balanceSubscriptionId: string | null = null;
  private manualClose = false;
  private currentUrl = '';
  private failedAttempts: string[] = [];

  setHandlers(handlers: DerivClientHandlers) {
    this.handlers = handlers;
  }

  get isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  get activeUrl(): string {
    return this.currentUrl;
  }

  connect(appId: string) {
    this.disconnect();
    this.manualClose = false;
    this.failedAttempts = [];
    const cleanAppId = encodeURIComponent(appId.trim() || '1089');
    const endpoints = DERIV_WS_ENDPOINTS.map((base) => `${base}?app_id=${cleanAppId}`);
    this.openEndpoint(endpoints, 0);
  }

  private openEndpoint(endpoints: string[], index: number) {
    if (this.manualClose) return;

    const url = endpoints[index];
    this.currentUrl = url;
    this.clearConnectTimeout();
    this.handlers.onAttempting?.(url, index + 1, endpoints.length);

    let opened = false;
    let handledFailure = false;
    let lastErrorDetail = '';

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.failedAttempts.push(`${url} -> constructor error: ${msg}`);
      this.handlers.onSocketError?.({
        url,
        eventType: 'exception',
        readyState: WebSocket.CLOSED,
        message: `WebSocket constructor threw on ${url}: ${msg}`,
      });
      if (index + 1 < endpoints.length) {
        const nextUrl = endpoints[index + 1];
        this.handlers.onFallback?.(url, nextUrl, `constructor error: ${msg}`);
        this.openEndpoint(endpoints, index + 1);
      } else {
        this.handlers.onAllEndpointsFailed?.(this.failedAttempts.join(' | '));
      }
      return;
    }

    this.ws = ws;

    const tryFallbackOrFail = (detail: string) => {
      if (handledFailure || this.manualClose) return;
      handledFailure = true;
      this.clearConnectTimeout();
      this.failedAttempts.push(`${url} -> ${detail}`);

      if (index + 1 < endpoints.length) {
        const nextUrl = endpoints[index + 1];
        this.handlers.onFallback?.(url, nextUrl, detail);
        this.openEndpoint(endpoints, index + 1);
      } else {
        this.handlers.onAllEndpointsFailed?.(this.failedAttempts.join(' | '));
      }
    };

    // Guard against hung handshakes so fallback triggers cleanly
    this.connectTimeoutTimer = window.setTimeout(() => {
      if (this.ws !== ws || opened || this.manualClose) return;
      const detail = 'handshake timeout after 10s';
      this.handlers.onSocketError?.({
        url,
        eventType: 'timeout',
        readyState: ws.readyState,
        message: `WebSocket timeout on ${url} (${readyStateLabel(ws.readyState)})`,
      });
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close(1000, 'Connection timeout');
      } catch {
        // Ignore close error
      }
      this.ws = null;
      tryFallbackOrFail(detail);
    }, 10000);

    ws.onopen = () => {
      if (this.ws !== ws) return;
      opened = true;
      this.clearConnectTimeout();
      this.startKeepAlive();
      this.handlers.onOpen?.(url);
    };

    ws.onmessage = (event: MessageEvent) => {
      if (this.ws !== ws) return;
      try {
        const data = JSON.parse(String(event.data)) as DerivMessage;
        this.handleMessage(data);
      } catch {
        // Ignore malformed non-JSON frames
      }
    };

    ws.onerror = (event: Event) => {
      if (this.ws !== ws) return;
      const stateStr = readyStateLabel(ws.readyState);
      const errMsg = `type=${event.type}, readyState=${stateStr}`;
      lastErrorDetail = errMsg;
      this.handlers.onSocketError?.({
        url,
        eventType: event.type,
        readyState: ws.readyState,
        message: `WebSocket error on ${url} (${errMsg})`,
      });
    };

    ws.onclose = (event: CloseEvent) => {
      if (this.ws !== ws) return;
      this.clearConnectTimeout();
      this.stopKeepAlive();
      this.tickSubscriptionId = null;
      this.balanceSubscriptionId = null;
      this.contractSubscriptionIds.clear();
      this.ws = null;

      if (this.manualClose) return;

      const closeInfo: DerivSocketCloseInfo = {
        url,
        code: event.code,
        reason: event.reason || '',
        wasClean: event.wasClean,
      };
      this.handlers.onClose?.(closeInfo);

      // If the socket failed before opening, automatically try fallback endpoint
      if (!opened) {
        const reasonPart = event.reason ? `reason="${event.reason}"` : 'reason=none';
        const errPart = lastErrorDetail ? `, ${lastErrorDetail}` : '';
        tryFallbackOrFail(`code=${event.code}, ${reasonPart}, wasClean=${event.wasClean}${errPart}`);
      }
    };
  }

  disconnect() {
    this.manualClose = true;
    this.clearConnectTimeout();
    this.stopKeepAlive();
    this.tickSubscriptionId = null;
    this.balanceSubscriptionId = null;
    this.contractSubscriptionIds.clear();
    this.failedAttempts = [];

    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(1000, 'Client disconnected');
      }
    }
  }

  private clearConnectTimeout() {
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.pingTimer = window.setInterval(() => {
      if (this.isOpen) {
        this.send({ ping: 1 });
      }
    }, 30000);
  }

  private stopKeepAlive() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private send(payload: Record<string, unknown>): number | null {
    if (!this.isOpen || !this.ws) return null;
    const id = this.reqId++;
    this.ws.send(JSON.stringify({ ...payload, req_id: id }));
    return id;
  }

  private handleMessage(data: DerivMessage) {
    if (data.error) {
      this.handlers.onApiError?.(data.error, data.msg_type);
      return;
    }

    switch (data.msg_type) {
      case 'authorize':
        if (data.authorize) {
          this.handlers.onAuthorize?.(data.authorize);
        }
        break;

      case 'balance':
        if (data.subscription?.id) {
          this.balanceSubscriptionId = data.subscription.id;
        }
        if (data.balance) {
          this.handlers.onBalance?.(data.balance);
        }
        break;

      case 'history':
        if (data.subscription?.id) {
          this.tickSubscriptionId = data.subscription.id;
        }
        if (data.history) {
          this.handlers.onHistory?.(data.history);
        }
        break;

      case 'tick':
        if (data.subscription?.id) {
          this.tickSubscriptionId = data.subscription.id;
        }
        if (data.tick) {
          this.handlers.onTick?.(data.tick);
        }
        break;

      case 'buy':
        if (data.buy) {
          this.handlers.onBuy?.(data.buy);
        }
        break;

      case 'proposal_open_contract':
        if (data.proposal_open_contract) {
          const cid = data.proposal_open_contract.contract_id;
          if (data.subscription?.id && cid) {
            this.contractSubscriptionIds.set(cid, data.subscription.id);
          }
          this.handlers.onContractUpdate?.(data.proposal_open_contract);
        }
        break;

      default:
        break;
    }
  }

  authorize(token: string) {
    return this.send({ authorize: token.trim() });
  }

  subscribeBalance() {
    if (this.balanceSubscriptionId) {
      this.send({ forget: this.balanceSubscriptionId });
      this.balanceSubscriptionId = null;
    }
    return this.send({ balance: 1, subscribe: 1 });
  }

  subscribeTicks(symbol: MarketSymbol, historyCount = 120) {
    // Clear any existing tick streams cleanly before starting a new symbol stream
    this.send({ forget_all: 'ticks' });
    this.tickSubscriptionId = null;
    return this.send({
      ticks_history: symbol,
      adjust_start_time: 1,
      count: historyCount,
      end: 'latest',
      style: 'ticks',
      subscribe: 1,
    });
  }

  buyRiseFall(params: {
    symbol: MarketSymbol;
    direction: TradeDirection;
    amount: number;
    duration: TradeDuration;
    currency: string;
  }) {
    const roundedAmount = Number(params.amount.toFixed(2));
    return this.send({
      buy: 1,
      price: roundedAmount,
      parameters: {
        amount: roundedAmount,
        basis: 'stake',
        contract_type: params.direction,
        currency: params.currency || 'USD',
        duration: params.duration,
        duration_unit: 's',
        symbol: params.symbol,
      },
    });
  }

  subscribeOpenContract(contractId: number) {
    return this.send({
      proposal_open_contract: 1,
      contract_id: contractId,
      subscribe: 1,
    });
  }

  forgetContract(contractId: number) {
    const subId = this.contractSubscriptionIds.get(contractId);
    if (subId) {
      this.send({ forget: subId });
      this.contractSubscriptionIds.delete(contractId);
    }
  }

  forgetTicks() {
    if (this.tickSubscriptionId) {
      this.send({ forget: this.tickSubscriptionId });
      this.tickSubscriptionId = null;
    } else if (this.isOpen) {
      this.send({ forget_all: 'ticks' });
    }
  }
}
