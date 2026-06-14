/** Backend API client (API mode). All methods throw ApiError on failure. */
import type { Candle, Timeframe, Zone } from "@/types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new ApiError("No backend configured (NEXT_PUBLIC_API_URL is empty)");
  const res = await fetch(`${API_URL}${path}`, init);
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? JSON.stringify(body);
    } catch {
      /* keep statusText */
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

interface ApiCandle {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function toCandle(c: ApiCandle): Candle {
  return {
    time: Math.floor(Date.parse(c.ts.endsWith("Z") ? c.ts : `${c.ts}Z`) / 1000),
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume,
  };
}

function dateFieldsToUnix(z: Record<string, unknown>): Zone {
  const conv = (v: unknown): number | null => {
    if (v === null || v === undefined) return null;
    const s = String(v);
    return Math.floor(Date.parse(s.endsWith("Z") ? s : `${s}Z`) / 1000);
  };
  return {
    ...(z as unknown as Zone),
    formation_date: conv(z.formation_date)!,
    base_start_date: conv(z.base_start_date),
    base_end_date: conv(z.base_end_date),
    last_test_date: conv(z.last_test_date),
    invalidation_date: conv(z.invalidation_date),
  };
}

export const api = {
  async health(): Promise<boolean> {
    try {
      await request<{ status: string }>("/api/health");
      return true;
    } catch {
      return false;
    }
  },

  async providers(): Promise<{ available: string[]; configured: string | null; api_mode: boolean }> {
    return request("/api/providers");
  },

  async symbols(): Promise<{ symbol: string; timeframe: string; candle_count: number }[]> {
    return request("/api/ohlcv/symbols");
  },

  /** Loads full history with pagination. */
  async candles(symbol: string, timeframe: Timeframe): Promise<Candle[]> {
    const pageSize = 100_000;
    let offset = 0;
    const all: Candle[] = [];
    for (;;) {
      const page = await request<{ candles: ApiCandle[]; has_more: boolean }>(
        `/api/ohlcv/${encodeURIComponent(symbol)}?timeframe=${timeframe}&limit=${pageSize}&offset=${offset}`
      );
      all.push(...page.candles.map(toCandle));
      if (!page.has_more) break;
      offset += pageSize;
    }
    return all;
  },

  async latest(symbol: string, timeframe: Timeframe, count = 2): Promise<Candle[]> {
    const res = await request<ApiCandle[]>(
      `/api/ohlcv/${encodeURIComponent(symbol)}/latest?timeframe=${timeframe}&count=${count}`
    );
    return res.map(toCandle);
  },

  async sync(symbol: string, timeframe: Timeframe): Promise<void> {
    await request(`/api/ohlcv/${encodeURIComponent(symbol)}/sync?timeframe=${timeframe}`, { method: "POST" });
  },

  async zones(symbol: string, timeframe: Timeframe): Promise<Zone[]> {
    const res = await request<Record<string, unknown>[]>(
      `/api/zones/${encodeURIComponent(symbol)}?timeframe=${timeframe}`
    );
    return res.map(dateFieldsToUnix);
  },

  async uploadCsv(
    kind: "ohlcv" | "zones",
    symbol: string,
    timeframe: Timeframe,
    file: File
  ): Promise<{ ok: boolean; rows_imported: number; errors: string[]; warnings: string[] }> {
    const form = new FormData();
    form.append("file", file);
    return request(`/api/upload/${kind}?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}`, {
      method: "POST",
      body: form,
    });
  },
};
