"""Smoke tests: health, CSV upload (OHLCV + zones), retrieval, stats, filters."""
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["DATABASE_URL"] = "sqlite:///./test_zoneview.db"

import pytest
from fastapi.testclient import TestClient

from app.database import init_db
from app.main import app

ZONE_HEADER = (
    "zone_id,type,structure,top,bottom,midpoint,proximal,distal,width,width_atr,"
    "formation_date,formation_idx,base_start_date,base_end_date,base_length,base_wick_frac,"
    "avg_atr,departure_body_atr,departure_close_ratio,leg_out_clear_atr,leg_out_disp_atr,"
    "leg_out_candles,leg_out_velocity,leg_out_vol_exp,leg_in_disp_atr,leg_in_candles,"
    "leg_in_velocity,disp_base_ratio,arrival_cleanliness,departure_volume_ratio,"
    "base_volume_ratio,trend_score,trend_aligned,strength,quality_score,weekly_trend_align,"
    "weekly_in_zone,weekly_dist_atr,weekly_zone_strength,weekly_zone_fresh,"
    "weekly_confluence_score,weekly_confirmed,freshness_score,strength_pit,"
    "adjusted_strength_posthoc,merged_count,test_count,status,last_test_date,invalidation_date"
)

ZONE_ROW = (
    "Z1,DEMAND,DBR,105.5,100.0,102.75,105.5,100.0,5.5,1.2,"
    "2024-03-01,120,2024-02-26,2024-02-29,4,0.3,"
    "2.1,1.8,0.7,2.5,3.1,"
    "5,0.62,1.4,2.2,6,"
    "0.37,1.41,0.8,1.9,"
    "0.6,0.55,true,7.2,0.81,0.5,"
    "false,1.2,6.1,true,"
    "0.66,true,0.9,7.0,"
    "6.8,1,0,ACTIVE,,"
)


@pytest.fixture(scope="module")
def client():
    if os.path.exists("test_zoneview.db"):
        os.remove("test_zoneview.db")
    init_db()
    with TestClient(app) as c:
        yield c
    if os.path.exists("test_zoneview.db"):
        os.remove("test_zoneview.db")


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_upload_ohlcv(client):
    csv = "date,open,high,low,close,volume\n2024-03-01,100,106,99,105,12000\n2024-03-02,105,108,104,107,9000\n"
    r = client.post(
        "/api/upload/ohlcv?symbol=TEST&timeframe=1D",
        files={"file": ("ohlcv.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    body = r.json()
    assert r.status_code == 200 and body["ok"] and body["rows_imported"] == 2


def test_upload_ohlcv_missing_column(client):
    csv = "date,open,high,low,close\n2024-03-01,100,106,99,105\n"
    r = client.post(
        "/api/upload/ohlcv?symbol=BAD",
        files={"file": ("bad.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    body = r.json()
    assert not body["ok"] and "volume" in body["errors"][0]


def test_get_candles(client):
    body = client.get("/api/ohlcv/TEST?timeframe=1D").json()
    assert body["total"] == 2 and body["candles"][0]["close"] == 105


def test_upload_zones(client):
    csv = ZONE_HEADER + "\n" + ZONE_ROW + "\n"
    r = client.post(
        "/api/upload/zones?symbol=TEST&timeframe=1D",
        files={"file": ("zones.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    body = r.json()
    assert r.status_code == 200 and body["ok"], body
    assert body["rows_imported"] == 1


def test_get_zones_and_filters(client):
    zones = client.get("/api/zones/TEST").json()
    assert len(zones) == 1 and zones[0]["zone_id"] == "Z1"
    assert zones[0]["weekly_confirmed"] is True
    assert client.get("/api/zones/TEST?type=SUPPLY").json() == []
    assert len(client.get("/api/zones/TEST?min_strength=5&fresh_only=true").json()) == 1


def test_zone_stats(client):
    stats = client.get("/api/zones/TEST/stats").json()
    assert stats["total_zones"] == 1
    assert stats["demand_zones"] == 1
    assert stats["fresh_zones"] == 1
    assert stats["by_structure"]["DBR"] == 1


def test_zone_csv_validation_error(client):
    bad_row = ZONE_ROW.replace("DEMAND", "SIDEWAYS")
    csv = ZONE_HEADER + "\n" + bad_row + "\n"
    r = client.post(
        "/api/upload/zones?symbol=TEST",
        files={"file": ("zones.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    body = r.json()
    assert not body["ok"] and "SUPPLY or DEMAND" in body["errors"][0]


def test_zone_csv_invalid_status(client):
    bad_row = ZONE_ROW.replace("ACTIVE", "EXPIRED")
    csv = ZONE_HEADER + "\n" + bad_row + "\n"
    r = client.post(
        "/api/upload/zones?symbol=TEST",
        files={"file": ("zones.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    body = r.json()
    assert not body["ok"] and "ACTIVE, TESTED or BROKEN" in body["errors"][0]


def test_zone_statuses_accepted(client):
    rows = [
        ZONE_ROW,
        ZONE_ROW.replace("Z1", "Z2").replace("ACTIVE", "TESTED"),
        ZONE_ROW.replace("Z1", "Z3").replace("ACTIVE", "BROKEN"),
    ]
    csv = ZONE_HEADER + "\n" + "\n".join(rows) + "\n"
    r = client.post(
        "/api/upload/zones?symbol=STATUSES&timeframe=1D",
        files={"file": ("zones.csv", io.BytesIO(csv.encode()), "text/csv")},
    )
    assert r.json()["ok"] and r.json()["rows_imported"] == 3
    stats = client.get("/api/zones/STATUSES/stats").json()
    assert stats["active_zones"] == 1
    assert stats["tested_zones"] == 1
    assert stats["broken_zones"] == 1


def test_providers_endpoint(client):
    body = client.get("/api/providers").json()
    assert "polygon" in body["available"] and body["api_mode"] is False
