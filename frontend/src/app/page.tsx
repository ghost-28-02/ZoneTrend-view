"use client";

/** App shell: top bar, filter sidebar, chart, bottom panel, upload dialog. */
import dynamic from "next/dynamic";
import { useState } from "react";

import { AnalyticsPanel } from "@/components/analytics/AnalyticsPanel";
import { TopBar } from "@/components/layout/TopBar";
import { FilterSidebar } from "@/components/sidebar/FilterSidebar";
import { ZoneTable } from "@/components/table/ZoneTable";
import { UploadPanel } from "@/components/upload/UploadPanel";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useDataStore } from "@/stores/dataStore";
import { useUiStore } from "@/stores/uiStore";

const TradingChart = dynamic(
  () => import("@/components/chart/TradingChart").then((m) => m.TradingChart),
  { ssr: false }
);

export default function Home() {
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const bottomOpen = useUiStore((s) => s.bottomOpen);
  const bottomTab = useUiStore((s) => s.bottomTab);
  const hasData = useDataStore((s) => s.candles.length > 0);
  const [uploadOpen, setUploadOpen] = useState(false);

  useAutoRefresh();

  const showUpload = uploadOpen || !hasData;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar onOpenUpload={() => setUploadOpen(true)} />

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && <FilterSidebar />}

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <TradingChart />
          </div>

          {bottomOpen && (
            <div className="h-64 shrink-0 border-t border-border bg-card/40">
              {bottomTab === "table" ? <ZoneTable /> : <AnalyticsPanel />}
            </div>
          )}
        </main>
      </div>

      {showUpload && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => hasData && setUploadOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg border border-border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground">Load market data</h2>
                <p className="text-xs text-muted-foreground">
                  Upload OHLCV + zone CSVs, or pull from the backend API.
                </p>
              </div>
              {hasData && (
                <button
                  onClick={() => setUploadOpen(false)}
                  className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  Close
                </button>
              )}
            </div>
            <UploadPanel onLoaded={() => setUploadOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
