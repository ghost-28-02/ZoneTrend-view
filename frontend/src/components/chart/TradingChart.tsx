"use client";

/**
 * Main TradingView-style chart: candlesticks, volume, indicators, zone
 * rectangles, crosshair tooltip, replay-aware rendering and zone focus.
 */
import {
  ColorType,
  CrosshairMode,
  createChart,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useMemo, useRef, useState } from "react";

import { INDICATOR_REGISTRY } from "@/lib/indicators";
import { clamp, indexAtOrBefore } from "@/lib/utils";
import { filterZones } from "@/lib/zoneFilter";
import { buildRenderZones } from "@/lib/zoneRender";
import { useDataStore } from "@/stores/dataStore";
import { useFilterStore } from "@/stores/filterStore";
import { useReplayStore } from "@/stores/replayStore";
import { useUiStore } from "@/stores/uiStore";
import type { Candle, Zone } from "@/types";

import { ZoneTooltip, type TooltipState } from "./ZoneTooltip";
import { ZonesPrimitive, type RenderZone } from "./zonesPrimitive";

const UP = "#22c55e";
const DOWN = "#ef4444";

function toCandleData(c: Candle): CandlestickData<Time> {
  return { time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close };
}

function toVolumeData(c: Candle): HistogramData<Time> {
  return {
    time: c.time as UTCTimestamp,
    value: c.volume,
    color: c.close >= c.open ? "rgba(34,197,94,0.45)" : "rgba(239,68,68,0.45)",
  };
}

interface Legend {
  candle: Candle | null;
}

export function TradingChart() {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const indicatorSeriesRef = useRef<Map<string, ISeriesApi<"Line">>>(new Map());
  const primitiveRef = useRef<ZonesPrimitive | null>(null);

  const lastAppliedIndexRef = useRef<number>(-2); // -2 = nothing applied, -1 = full data
  const lastCandlesRef = useRef<Candle[] | null>(null);
  const firstLoadRef = useRef(true);

  // refs used inside the (stable) crosshair handler
  const hoverDataRef = useRef<{ renderZones: RenderZone[]; zoneById: Map<string, Zone> }>({
    renderZones: [],
    zoneById: new Map(),
  });

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [legend, setLegend] = useState<Legend>({ candle: null });

  const candles = useDataStore((s) => s.candles);
  const zones = useDataStore((s) => s.zones);
  const symbol = useDataStore((s) => s.symbol);
  const timeframe = useDataStore((s) => s.timeframe);

  const filters = useFilterStore();
  const replayEnabled = useReplayStore((s) => s.enabled);
  const replayIndex = useReplayStore((s) => s.index);

  const indicators = useUiStore((s) => s.indicators);
  const showVolume = useUiStore((s) => s.showVolume);
  const highlightedZoneId = useUiStore((s) => s.highlightedZoneId);
  const focusZoneId = useUiStore((s) => s.focusZoneId);
  const focusNonce = useUiStore((s) => s.focusNonce);

  const times = useMemo(() => {
    const arr = new Float64Array(candles.length);
    for (let i = 0; i < candles.length; i++) arr[i] = candles[i].time;
    return arr;
  }, [candles]);

  const lastIndex = replayEnabled ? clamp(replayIndex, 0, candles.length - 1) : candles.length - 1;
  const replayTime = replayEnabled && candles.length ? candles[lastIndex].time : null;

  const filteredZones = useMemo(
    () =>
      filterZones(
        zones,
        {
          types: filters.types,
          structures: filters.structures,
          statuses: filters.statuses,
          minStrength: filters.minStrength,
          minQuality: filters.minQuality,
          weeklyConfirmedOnly: filters.weeklyConfirmedOnly,
          freshOnly: filters.freshOnly,
          search: "", // search narrows the table, not the chart
        },
        replayTime
      ),
    [
      zones,
      filters.types,
      filters.structures,
      filters.statuses,
      filters.minStrength,
      filters.minQuality,
      filters.weeklyConfirmedOnly,
      filters.freshOnly,
      replayTime,
    ]
  );

  const renderZones = useMemo(
    () => (candles.length ? buildRenderZones(filteredZones, times, lastIndex, highlightedZoneId) : []),
    [filteredZones, times, lastIndex, highlightedZoneId, candles.length]
  );

  /* ---------- chart lifecycle ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#9ca3af",
        fontSize: 12,
      },
      grid: {
        vertLines: { color: "rgba(42, 46, 57, 0.5)" },
        horzLines: { color: "rgba(42, 46, 57, 0.5)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#6b7280", labelBackgroundColor: "#374151" },
        horzLine: { color: "#6b7280", labelBackgroundColor: "#374151" },
      },
      rightPriceScale: { borderColor: "rgba(42,46,57,0.8)" },
      timeScale: {
        borderColor: "rgba(42,46,57,0.8)",
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 5,
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: UP,
      downColor: DOWN,
      borderUpColor: UP,
      borderDownColor: DOWN,
      wickUpColor: UP,
      wickDownColor: DOWN,
    });

    const volumeSeries = chart.addHistogramSeries({
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    const primitive = new ZonesPrimitive();
    candleSeries.attachPrimitive(primitive);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    primitiveRef.current = primitive;
    lastAppliedIndexRef.current = -2;
    lastCandlesRef.current = null;
    firstLoadRef.current = true;

    // crosshair → legend + zone tooltip (rAF-throttled)
    let raf = 0;
    let pending: MouseEventParams<Time> | null = null;

    const process = () => {
      raf = 0;
      const param = pending;
      pending = null;
      if (!param || !param.point || param.logical === undefined) {
        setTooltip(null);
        setLegend({ candle: null });
        return;
      }
      const cs = candleSeriesRef.current;
      if (!cs) return;

      const bar = param.seriesData.get(cs) as CandlestickData<Time> | undefined;
      const vol = volumeSeriesRef.current ? (param.seriesData.get(volumeSeriesRef.current) as HistogramData<Time> | undefined) : undefined;
      setLegend(
        bar
          ? {
              candle: {
                time: bar.time as number,
                open: bar.open,
                high: bar.high,
                low: bar.low,
                close: bar.close,
                volume: vol?.value ?? 0,
              },
            }
          : { candle: null }
      );

      const price = cs.coordinateToPrice(param.point.y);
      if (price === null) {
        setTooltip(null);
        return;
      }
      const logical = param.logical as number;
      const { renderZones: rz, zoneById } = hoverDataRef.current;
      let best: RenderZone | null = null;
      for (const z of rz) {
        const end = z.extendRight ? Number.POSITIVE_INFINITY : z.endLogical;
        if (logical >= z.startLogical && logical <= end && price >= z.bottom && price <= z.top) {
          if (!best || z.top - z.bottom < best.top - best.bottom) best = z;
        }
      }
      if (best) {
        const zone = zoneById.get(best.id);
        if (zone) {
          setTooltip({ x: param.point.x, y: param.point.y, zone });
          return;
        }
      }
      setTooltip(null);
    };

    const onCrosshair = (param: MouseEventParams<Time>) => {
      pending = param;
      if (!raf) raf = requestAnimationFrame(process);
    };
    chart.subscribeCrosshairMove(onCrosshair);

    return () => {
      chart.unsubscribeCrosshairMove(onCrosshair);
      if (raf) cancelAnimationFrame(raf);
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      primitiveRef.current = null;
      indicatorSeriesRef.current.clear();
    };
  }, []);

  /* ---------- candle + volume data (replay-aware, incremental) ---------- */
  useEffect(() => {
    const series = candleSeriesRef.current;
    const volume = volumeSeriesRef.current;
    const chart = chartRef.current;
    if (!series || !volume || !chart) return;

    const candlesChanged = lastCandlesRef.current !== candles;
    const prev = lastAppliedIndexRef.current;

    if (!candles.length) {
      series.setData([]);
      volume.setData([]);
      lastCandlesRef.current = candles;
      lastAppliedIndexRef.current = -2;
      return;
    }

    if (!replayEnabled) {
      if (candlesChanged || prev !== -1) {
        series.setData(candles.map(toCandleData));
        volume.setData(showVolume ? candles.map(toVolumeData) : []);
        lastAppliedIndexRef.current = -1;
        lastCandlesRef.current = candles;
        if (firstLoadRef.current) {
          chart.timeScale().fitContent();
          firstLoadRef.current = false;
        }
      }
      return;
    }

    const idx = clamp(replayIndex, 0, candles.length - 1);
    if (!candlesChanged && prev >= 0 && idx === prev + 1) {
      // stepping forward: O(1) incremental update
      series.update(toCandleData(candles[idx]));
      if (showVolume) volume.update(toVolumeData(candles[idx]));
      lastAppliedIndexRef.current = idx;
    } else if (candlesChanged || idx !== prev) {
      const slice = candles.slice(0, idx + 1);
      series.setData(slice.map(toCandleData));
      volume.setData(showVolume ? slice.map(toVolumeData) : []);
      lastAppliedIndexRef.current = idx;
      lastCandlesRef.current = candles;
    }
  }, [candles, replayEnabled, replayIndex, showVolume]);

  /* ---------- zones → primitive + hover model ---------- */
  useEffect(() => {
    primitiveRef.current?.setZones(renderZones);
    const zoneById = new Map<string, Zone>();
    for (const z of filteredZones) zoneById.set(z.zone_id, z);
    hoverDataRef.current = { renderZones, zoneById };
  }, [renderZones, filteredZones]);

  /* ---------- indicators ---------- */
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const seriesMap = indicatorSeriesRef.current;
    const data = replayEnabled ? candles.slice(0, lastIndex + 1) : candles;

    for (const def of INDICATOR_REGISTRY) {
      const enabled = indicators.includes(def.id);
      const existing = seriesMap.get(def.id);
      if (enabled) {
        const series =
          existing ??
          chart.addLineSeries({
            color: def.color,
            lineWidth: 2,
            priceScaleId: def.kind === "pane" ? "indicator-pane" : "right",
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          });
        if (!existing) {
          if (def.kind === "pane") {
            chart.priceScale("indicator-pane").applyOptions({ scaleMargins: { top: 0.65, bottom: 0.2 } });
          }
          seriesMap.set(def.id, series);
        }
        const points = def.compute(data).map(
          (p): LineData<Time> => ({ time: p.time as UTCTimestamp, value: p.value })
        );
        series.setData(points);
      } else if (existing) {
        chart.removeSeries(existing);
        seriesMap.delete(def.id);
      }
    }
  }, [indicators, candles, replayEnabled, lastIndex]);

  /* ---------- focus a zone (table row click) ---------- */
  useEffect(() => {
    if (!focusNonce || !focusZoneId) return;
    const chart = chartRef.current;
    if (!chart || !candles.length) return;
    const zone = zones.find((z) => z.zone_id === focusZoneId);
    if (!zone) return;
    let startIdx = indexAtOrBefore(times, zone.formation_date);
    if (startIdx === -1) startIdx = 0;
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(0, startIdx - 40),
      to: Math.min(candles.length + 10, startIdx + 80),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce]);

  const c = legend.candle;
  const changePct = c ? ((c.close - c.open) / c.open) * 100 : 0;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />

      {/* OHLCV legend */}
      <div className="pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap items-center gap-x-3 rounded bg-background/60 px-2 py-1 font-mono text-xs text-muted-foreground backdrop-blur-sm">
        <span className="font-semibold text-foreground">
          {symbol} · {timeframe}
        </span>
        {c && (
          <>
            <span>
              O <span className="text-foreground">{c.open.toFixed(2)}</span>
            </span>
            <span>
              H <span className="text-foreground">{c.high.toFixed(2)}</span>
            </span>
            <span>
              L <span className="text-foreground">{c.low.toFixed(2)}</span>
            </span>
            <span>
              C{" "}
              <span className={c.close >= c.open ? "text-demand" : "text-supply"}>
                {c.close.toFixed(2)} ({changePct >= 0 ? "+" : ""}
                {changePct.toFixed(2)}%)
              </span>
            </span>
            <span>
              V <span className="text-foreground">{Intl.NumberFormat("en", { notation: "compact" }).format(c.volume)}</span>
            </span>
          </>
        )}
      </div>

      {tooltip && <ZoneTooltip state={tooltip} container={containerRef.current} />}

      {!candles.length && (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <p className="text-sm text-muted-foreground">No data loaded — upload a CSV or connect an API.</p>
        </div>
      )}
    </div>
  );
}
