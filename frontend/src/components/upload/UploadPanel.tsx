"use client";

/**
 * Data loading panel: drag-and-drop CSV upload (OHLCV + zones) with
 * validation feedback, plus API-mode controls when a backend is configured.
 */
import { CheckCircle2, CloudDownload, FileSpreadsheet, UploadCloud, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { API_URL, api } from "@/lib/api";
import { parseOhlcvCsv, parseZonesCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/stores/dataStore";
import { useReplayStore } from "@/stores/replayStore";
import type { Timeframe } from "@/types";
import { TIMEFRAMES } from "@/types";

type Kind = "ohlcv" | "zones";

interface FileStatus {
  name: string;
  ok: boolean;
  message: string;
  warnings: string[];
}

function DropZone({
  kind,
  status,
  onFile,
}: {
  kind: Kind;
  status: FileStatus | null;
  onFile: (file: File) => void;
}) {
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const file = e.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [onFile]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-5 text-center transition-colors",
        drag ? "border-primary bg-primary/10" : "border-border hover:border-muted-foreground/50 hover:bg-muted/30"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      {status ? (
        status.ok ? (
          <CheckCircle2 className="h-6 w-6 text-demand" />
        ) : (
          <XCircle className="h-6 w-6 text-supply" />
        )
      ) : (
        <UploadCloud className="h-6 w-6 text-muted-foreground" />
      )}
      <p className="text-xs font-medium text-foreground">
        {kind === "ohlcv" ? "OHLCV CSV" : "Zones CSV"}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {status ? status.message : "Drag & drop or click to browse"}
      </p>
      {status?.warnings.slice(0, 3).map((w, i) => (
        <p key={i} className="text-[10px] text-yellow-500">
          {w}
        </p>
      ))}
    </div>
  );
}

export function UploadPanel({ onLoaded }: { onLoaded?: () => void }) {
  const { setCandles, setZones, setSymbol, setMode, symbol } = useDataStore();
  const disableReplay = useReplayStore((s) => s.disable);

  const [ohlcvStatus, setOhlcvStatus] = useState<FileStatus | null>(null);
  const [zonesStatus, setZonesStatus] = useState<FileStatus | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [tf, setTf] = useState<Timeframe>("1D");
  const [symbolInput, setSymbolInput] = useState(symbol === "SYMBOL" ? "" : symbol);

  // API mode
  const [apiAvailable, setApiAvailable] = useState(false);
  const [apiConfigured, setApiConfigured] = useState<string | null>(null);
  const [apiSymbol, setApiSymbol] = useState("");
  const [apiBusy, setApiBusy] = useState(false);

  useEffect(() => {
    if (!API_URL) return;
    api
      .providers()
      .then((p) => {
        setApiAvailable(true);
        setApiConfigured(p.configured);
      })
      .catch(() => setApiAvailable(false));
  }, []);

  const handleOhlcv = useCallback(
    async (file: File) => {
      setErrors([]);
      const result = await parseOhlcvCsv(file);
      if (!result.errors.length) {
        setCandles(result.data, tf);
        setMode("csv");
        disableReplay();
        if (symbolInput) setSymbol(symbolInput.toUpperCase());
        setOhlcvStatus({
          name: file.name,
          ok: true,
          message: `${file.name} — ${result.data.length.toLocaleString()} candles loaded`,
          warnings: result.warnings,
        });
        onLoaded?.();
      } else {
        setOhlcvStatus({ name: file.name, ok: false, message: `${file.name} — validation failed`, warnings: [] });
        setErrors(result.errors);
      }
    },
    [setCandles, setMode, setSymbol, symbolInput, tf, disableReplay, onLoaded]
  );

  const handleZones = useCallback(
    async (file: File) => {
      setErrors([]);
      const result = await parseZonesCsv(file);
      if (!result.errors.length) {
        setZones(result.data);
        setZonesStatus({
          name: file.name,
          ok: true,
          message: `${file.name} — ${result.data.length.toLocaleString()} zones loaded`,
          warnings: result.warnings,
        });
        onLoaded?.();
      } else {
        setZonesStatus({ name: file.name, ok: false, message: `${file.name} — validation failed`, warnings: [] });
        setErrors(result.errors);
      }
    },
    [setZones, onLoaded]
  );

  const loadFromApi = useCallback(async () => {
    if (!apiSymbol) return;
    setApiBusy(true);
    setErrors([]);
    try {
      if (apiConfigured) {
        await api.sync(apiSymbol.toUpperCase(), tf);
      }
      const [candles, zones] = await Promise.all([
        api.candles(apiSymbol.toUpperCase(), tf),
        api.zones(apiSymbol.toUpperCase(), tf).catch(() => []),
      ]);
      if (!candles.length) {
        setErrors([`No candles found for ${apiSymbol.toUpperCase()} (${tf}). Sync from provider or upload a CSV.`]);
      } else {
        setCandles(candles, tf);
        setZones(zones);
        setSymbol(apiSymbol.toUpperCase());
        setMode("api");
        disableReplay();
        onLoaded?.();
      }
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)]);
    } finally {
      setApiBusy(false);
    }
  }, [apiSymbol, tf, apiConfigured, setCandles, setZones, setSymbol, setMode, disableReplay, onLoaded]);

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-1">
          <label className="text-[11px] text-muted-foreground">Symbol label</label>
          <Input
            placeholder="e.g. AAPL"
            value={symbolInput}
            onChange={(e) => setSymbolInput(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-muted-foreground">Data timeframe</label>
          <select
            value={tf}
            onChange={(e) => setTf(e.target.value as Timeframe)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground outline-none"
          >
            {TIMEFRAMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DropZone kind="ohlcv" status={ohlcvStatus} onFile={handleOhlcv} />
        <DropZone kind="zones" status={zonesStatus} onFile={handleZones} />
      </div>

      {errors.length > 0 && (
        <div className="max-h-36 space-y-0.5 overflow-y-auto rounded-md border border-supply/40 bg-supply/10 p-2.5">
          {errors.map((err, i) => (
            <p key={i} className="text-[11px] text-supply">
              {err}
            </p>
          ))}
        </div>
      )}

      {apiAvailable && (
        <div className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            <p className="text-xs font-semibold text-foreground">API mode</p>
            <span className="text-[10px] text-muted-foreground">
              {apiConfigured ? `provider: ${apiConfigured}` : "backend storage (no live provider)"}
            </span>
          </div>
          <div className="flex gap-2">
            <Input placeholder="Symbol, e.g. AAPL" value={apiSymbol} onChange={(e) => setApiSymbol(e.target.value)} />
            <Button size="sm" onClick={loadFromApi} disabled={apiBusy || !apiSymbol}>
              <CloudDownload className="mr-1.5 h-3.5 w-3.5" />
              {apiBusy ? "Loading…" : apiConfigured ? "Fetch & load" : "Load"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
