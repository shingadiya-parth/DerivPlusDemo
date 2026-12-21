import { useEffect, useRef } from 'react';
import { getMarketBySymbol } from '../constants/markets';
import type { StrategyEvaluation } from '../strategies/types';
import type { ActiveContract, ConnectionState, MarketSymbol, TickPoint } from '../types/trading';

interface LiveTickChartProps {
  ticks: TickPoint[];
  evaluation: StrategyEvaluation;
  symbol: MarketSymbol;
  pipSize: number;
  fastPeriod: number;
  slowPeriod: number;
  activeContract: ActiveContract | null;
  connectionState: ConnectionState;
  isBotRunning: boolean;
}

export function LiveTickChart({
  ticks,
  evaluation,
  symbol,
  pipSize,
  fastPeriod,
  slowPeriod,
  activeContract,
  connectionState,
  isBotRunning,
}: LiveTickChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const market = getMarketBySymbol(symbol);
  const latestTick = ticks.length > 0 ? ticks[ticks.length - 1] : null;
  const previousTick = ticks.length > 1 ? ticks[ticks.length - 2] : null;
  const priceDelta =
    latestTick && previousTick ? latestTick.quote - previousTick.quote : 0;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(240, rect.width);
      const height = Math.max(220, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (ticks.length < 2) {
        // Subtle empty grid background
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 5; i++) {
          const y = (height / 5) * i;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        return;
      }

      const paddingLeft = 10;
      const paddingRight = 68;
      const paddingTop = 20;
      const paddingBottom = 26;
      const plotW = Math.max(100, width - paddingLeft - paddingRight);
      const plotH = Math.max(80, height - paddingTop - paddingBottom);

      // Visible window: up to last 90 ticks for crisp readable crossover spacing
      const windowSize = 90;
      const startIndex = Math.max(0, ticks.length - windowSize);
      const visibleTicks = ticks.slice(startIndex);
      const visibleFast = evaluation.fastSeries.slice(startIndex);
      const visibleSlow = evaluation.slowSeries.slice(startIndex);

      let minVal = Infinity;
      let maxVal = -Infinity;

      for (const t of visibleTicks) {
        if (t.quote < minVal) minVal = t.quote;
        if (t.quote > maxVal) maxVal = t.quote;
      }
      for (const v of visibleFast) {
        if (v !== null) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
      for (const v of visibleSlow) {
        if (v !== null) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
      if (activeContract?.entrySpot !== null && activeContract?.entrySpot !== undefined) {
        if (activeContract.entrySpot < minVal) minVal = activeContract.entrySpot;
        if (activeContract.entrySpot > maxVal) maxVal = activeContract.entrySpot;
      }

      const span = Math.max(maxVal - minVal, 1e-6);
      const padVal = span * 0.14;
      const yMin = minVal - padVal;
      const yMax = maxVal + padVal;
      const ySpan = yMax - yMin;

      const xForIndex = (i: number) =>
        paddingLeft + (i / Math.max(1, visibleTicks.length - 1)) * plotW;
      const yForValue = (val: number) =>
        paddingTop + (1 - (val - yMin) / ySpan) * plotH;

      // Horizontal grid & price axis labels
      const gridLines = 4;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= gridLines; i++) {
        const ratio = i / gridLines;
        const val = yMax - ratio * ySpan;
        const y = paddingTop + ratio * plotH;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(paddingLeft, y);
        ctx.lineTo(width - paddingRight, y);
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.fillText(val.toFixed(pipSize), width - paddingRight + 8, y);
      }

      // Vertical time labels (start, middle, end)
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const timeMarks = [0, Math.floor((visibleTicks.length - 1) / 2), visibleTicks.length - 1];
      for (const idx of timeMarks) {
        const tick = visibleTicks[idx];
        if (!tick) continue;
        const d = new Date(tick.epoch * 1000);
        const label = d.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
        ctx.fillStyle = '#475569';
        const x = Math.min(width - paddingRight - 22, Math.max(paddingLeft + 24, xForIndex(idx)));
        ctx.fillText(label, x, height - 18);
      }

      // Soft area fill under live price line
      const grad = ctx.createLinearGradient(0, paddingTop, 0, paddingTop + plotH);
      grad.addColorStop(0, 'rgba(148, 163, 184, 0.16)');
      grad.addColorStop(1, 'rgba(148, 163, 184, 0.0)');

      ctx.beginPath();
      visibleTicks.forEach((t, i) => {
        const x = xForIndex(i);
        const y = yForValue(t.quote);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(xForIndex(visibleTicks.length - 1), paddingTop + plotH);
      ctx.lineTo(xForIndex(0), paddingTop + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Active contract entry barrier line
      if (activeContract?.entrySpot !== null && activeContract?.entrySpot !== undefined) {
        const entryY = yForValue(activeContract.entrySpot);
        const isRise = activeContract.direction === 'CALL';
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = isRise ? 'rgba(16, 229, 135, 0.85)' : 'rgba(255, 69, 96, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(paddingLeft, entryY);
        ctx.lineTo(width - paddingRight, entryY);
        ctx.stroke();
        ctx.restore();

        // Entry tag on right axis
        ctx.fillStyle = isRise ? '#10E587' : '#FF4560';
        ctx.fillRect(width - paddingRight + 2, entryY - 9, 64, 18);
        ctx.fillStyle = '#080B10';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(activeContract.entrySpot.toFixed(pipSize), width - paddingRight + 34, entryY);
      }

      // Live tick price line
      ctx.beginPath();
      visibleTicks.forEach((t, i) => {
        const x = xForIndex(i);
        const y = yForValue(t.quote);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Slow SMA line (Amber)
      ctx.beginPath();
      let startedSlow = false;
      visibleSlow.forEach((v, i) => {
        if (v === null) return;
        const x = xForIndex(i);
        const y = yForValue(v);
        if (!startedSlow) {
          ctx.moveTo(x, y);
          startedSlow = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Fast SMA line (Neon Emerald)
      ctx.beginPath();
      let startedFast = false;
      visibleFast.forEach((v, i) => {
        if (v === null) return;
        const x = xForIndex(i);
        const y = yForValue(v);
        if (!startedFast) {
          ctx.moveTo(x, y);
          startedFast = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.strokeStyle = '#10E587';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Crossover markers
      for (const cross of evaluation.crossovers) {
        const localIdx = cross.index - startIndex;
        if (localIdx < 0 || localIdx >= visibleTicks.length) continue;
        const x = xForIndex(localIdx);
        const y = yForValue(cross.quote);
        const isCall = cross.direction === 'CALL';

        ctx.beginPath();
        if (isCall) {
          ctx.moveTo(x, y - 9);
          ctx.lineTo(x - 5.5, y + 1);
          ctx.lineTo(x + 5.5, y + 1);
        } else {
          ctx.moveTo(x, y + 9);
          ctx.lineTo(x - 5.5, y - 1);
          ctx.lineTo(x + 5.5, y - 1);
        }
        ctx.closePath();
        ctx.fillStyle = isCall ? '#10E587' : '#FF4560';
        ctx.fill();
      }

      // Latest live spot dot & price label on right axis
      const lastIdx = visibleTicks.length - 1;
      const lastX = xForIndex(lastIdx);
      const lastY = yForValue(visibleTicks[lastIdx].quote);

      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#080B10';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Right-axis pill for latest quote
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(width - paddingRight + 2, lastY - 9, 64, 18);
      ctx.fillStyle = '#080B10';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(visibleTicks[lastIdx].quote.toFixed(pipSize), width - paddingRight + 34, lastY);
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(container);
    return () => observer.disconnect();
  }, [ticks, evaluation, pipSize, activeContract]);

  return (
    <section
      aria-label="Live tick chart and moving average crossover visualizer"
      className="bg-[#0F141C] border border-white/[0.07] rounded-xl overflow-hidden"
    >
      {/* Chart header */}
      <div className="px-4 py-3 sm:px-5 border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-base font-semibold text-slate-100 whitespace-nowrap">
              {market.name}
            </h2>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs text-slate-400">{symbol}</span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 hidden sm:inline">{market.tickIntervalLabel}</span>
          </div>

          <div className="mt-1 flex items-center gap-4 text-xs text-slate-400 flex-wrap font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#10E587] inline-block" aria-hidden="true" />
              Fast SMA({fastPeriod}):{' '}
              <span className="text-slate-200">
                {evaluation.latestFast !== null ? evaluation.latestFast.toFixed(pipSize) : '—'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-amber-400 inline-block" aria-hidden="true" />
              Slow SMA({slowPeriod}):{' '}
              <span className="text-slate-200">
                {evaluation.latestSlow !== null ? evaluation.latestSlow.toFixed(pipSize) : '—'}
              </span>
            </span>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono text-xl sm:text-2xl font-semibold text-slate-100 tabular-nums">
            {latestTick ? latestTick.quote.toFixed(pipSize) : '—'}
          </div>
          {latestTick && (
            <div
              className={`font-mono text-xs tabular-nums ${
                priceDelta > 0
                  ? 'text-[#10E587]'
                  : priceDelta < 0
                  ? 'text-[#FF4560]'
                  : 'text-slate-500'
              }`}
            >
              {priceDelta > 0 ? '+' : ''}
              {priceDelta.toFixed(pipSize)}
            </div>
          )}
        </div>
      </div>

      {/* Canvas area */}
      <div ref={containerRef} className="relative h-[260px] sm:h-[310px] w-full">
        <canvas ref={canvasRef} className="block w-full h-full" />

        {ticks.length < 2 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
            <p className="text-sm font-medium text-slate-300">
              {connectionState === 'connected'
                ? `Loading live ticks for ${market.name}...`
                : 'Connect your Deriv API token to stream live ticks'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              {connectionState === 'connected'
                ? 'Fast and Slow SMA crossover lines will render as soon as historical ticks arrive.'
                : 'Direct browser-to-Deriv WebSocket connection with no middleman server.'}
            </p>
          </div>
        )}
      </div>

      {/* Compact strategy status strip */}
      <div className="px-4 py-2.5 sm:px-5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">{evaluation.reason}</span>
        <span
          className={`font-medium whitespace-nowrap ${
            isBotRunning
              ? 'text-[#10E587]'
              : evaluation.trend === 'bullish'
              ? 'text-[#10E587]/80'
              : evaluation.trend === 'bearish'
              ? 'text-[#FF4560]/80'
              : 'text-slate-500'
          }`}
        >
          {isBotRunning
            ? 'Auto-trade armed'
            : evaluation.trend === 'bullish'
            ? 'Bullish bias'
            : evaluation.trend === 'bearish'
            ? 'Bearish bias'
            : 'Idle'}
        </span>
      </div>
    </section>
  );
}
