/**
 * Custom lightweight-charts series primitive that paints supply/demand zones
 * as horizontal rectangles directly on the chart canvas.
 *
 * Performance: draws only zones intersecting the visible logical range; a
 * single primitive handles all zones (no per-zone series), so 10,000+ zones
 * render without lag.
 */
import type {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from "lightweight-charts";

/** Pre-computed render model for one zone (built in React, consumed here). */
export interface RenderZone {
  id: string;
  startLogical: number;
  /** Logical index where the zone stops (invalidation or last candle). */
  endLogical: number;
  /** Extend to the right edge of the chart (no invalidation). */
  extendRight: boolean;
  top: number;
  bottom: number;
  fillColor: string;
  borderColor: string;
  lineWidth: number;
  dashed: boolean;
  highlighted: boolean;
}

interface BitmapScope {
  context: CanvasRenderingContext2D;
  horizontalPixelRatio: number;
  verticalPixelRatio: number;
  bitmapSize: { width: number; height: number };
}

interface CanvasTarget {
  useBitmapCoordinateSpace(fn: (scope: BitmapScope) => void): void;
}

export class ZonesPrimitive implements ISeriesPrimitive<Time> {
  private _zones: RenderZone[] = [];
  private _chart: IChartApi | null = null;
  private _series: ISeriesApi<SeriesType> | null = null;
  private _requestUpdate: (() => void) | null = null;
  private _paneView = new ZonesPaneView(this);

  setZones(zones: RenderZone[]): void {
    this._zones = zones;
    this._requestUpdate?.();
  }

  zones(): RenderZone[] {
    return this._zones;
  }

  chart(): IChartApi | null {
    return this._chart;
  }

  series(): ISeriesApi<SeriesType> | null {
    return this._series;
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this._chart = param.chart;
    this._series = param.series;
    this._requestUpdate = param.requestUpdate;
  }

  detached(): void {
    this._chart = null;
    this._series = null;
    this._requestUpdate = null;
  }

  updateAllViews(): void {
    this._paneView.update();
  }

  paneViews() {
    return [this._paneView];
  }
}

class ZonesPaneView {
  private _renderer: ZonesRenderer;

  constructor(source: ZonesPrimitive) {
    this._renderer = new ZonesRenderer(source);
  }

  update(): void {
    /* coordinates resolved at draw time */
  }

  renderer() {
    return this._renderer;
  }

  zOrder() {
    return "bottom" as const;
  }
}

class ZonesRenderer {
  constructor(private _source: ZonesPrimitive) {}

  draw(target: unknown): void {
    const chart = this._source.chart();
    const series = this._source.series();
    if (!chart || !series) return;

    const timeScale = chart.timeScale();
    const range = timeScale.getVisibleLogicalRange();
    if (!range) return;

    (target as CanvasTarget).useBitmapCoordinateSpace((scope) => {
      const { context: ctx, horizontalPixelRatio: hr, verticalPixelRatio: vr, bitmapSize } = scope;
      const width = bitmapSize.width;
      const height = bitmapSize.height;
      const visFrom = range.from;
      const visTo = range.to;

      for (const zone of this._source.zones()) {
        const effectiveEnd = zone.extendRight ? Number.POSITIVE_INFINITY : zone.endLogical;
        if (zone.startLogical > visTo || effectiveEnd < visFrom) continue;

        // X: clamp logicals just beyond the viewport so logicalToCoordinate stays valid.
        const startL = Math.max(zone.startLogical, visFrom - 2);
        const x1m = timeScale.logicalToCoordinate(startL as never);
        if (x1m === null) continue;
        let x2: number;
        if (zone.extendRight || zone.endLogical > visTo) {
          x2 = width;
        } else {
          const endL = Math.min(zone.endLogical, visTo + 2);
          const x2m = timeScale.logicalToCoordinate(endL as never);
          if (x2m === null) continue;
          x2 = Math.min(width, x2m * hr);
        }
        const x1 = Math.max(0, x1m * hr);
        if (x2 <= x1) continue;

        // Y
        const y1m = series.priceToCoordinate(zone.top);
        const y2m = series.priceToCoordinate(zone.bottom);
        if (y1m === null || y2m === null) continue;
        const y1 = Math.max(0, Math.min(height, y1m * vr));
        const y2 = Math.max(0, Math.min(height, y2m * vr));
        if (y2 <= y1) continue;

        ctx.fillStyle = zone.fillColor;
        ctx.fillRect(x1, y1, x2 - x1, y2 - y1);

        ctx.strokeStyle = zone.borderColor;
        ctx.lineWidth = Math.max(1, zone.lineWidth * vr);
        ctx.setLineDash(zone.dashed ? [6 * hr, 4 * hr] : []);
        ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
        ctx.setLineDash([]);

        if (zone.highlighted) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
          ctx.lineWidth = 2 * vr;
          ctx.strokeRect(x1 - 1, y1 - 1, x2 - x1 + 2, y2 - y1 + 2);
        }
      }
    });
  }
}
