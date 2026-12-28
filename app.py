from __future__ import annotations

import math
import os
from datetime import datetime, timedelta
from flask import Flask, jsonify, render_template, request

from data.sample_data import (
    DESTINATION_CITIES,
    HUBS,
    STAGES,
    _build_timeline,
    get_initial_orders,
    get_initial_settings,
)

app = Flask(__name__)

# In-memory store initialized with realistic portfolio telemetry
ORDERS: list[dict] = get_initial_orders()
SETTINGS: dict = get_initial_settings()
PREDICTION_HISTORY: list[dict] = [
    {
        "id": "PRD-901",
        "route": "Chennai Central Hub → Whitefield, Bengaluru",
        "distance_km": 342.0,
        "predicted_eta": "58.0 hrs",
        "delay_risk": 84,
        "risk_level": "High",
        "confidence": 84.7,
        "timestamp": "10:15 AM",
    },
    {
        "id": "PRD-902",
        "route": "Mumbai Bhiwandi Hub → Andheri West, Mumbai",
        "distance_km": 34.5,
        "predicted_eta": "42.0 hrs",
        "delay_risk": 79,
        "risk_level": "High",
        "confidence": 88.4,
        "timestamp": "09:48 AM",
    },
    {
        "id": "PRD-903",
        "route": "Chennai Central Hub → T. Nagar, Chennai",
        "distance_km": 12.4,
        "predicted_eta": "14.0 hrs",
        "delay_risk": 16,
        "risk_level": "Low",
        "confidence": 97.2,
        "timestamp": "09:12 AM",
    },
]

NOTIFICATIONS = [
    {
        "id": "n1",
        "title": "High Delay Risk Detected",
        "desc": "ORD-1048 (Bengaluru corridor) flagged for traffic surge (+6.5 hrs).",
        "time": "4m ago",
        "type": "warning",
    },
    {
        "id": "n2",
        "title": "Route Optimization Complete",
        "desc": "AI batch rerouting saved 41.8 km across 6 Chennai last-mile drops.",
        "time": "18m ago",
        "type": "purple",
    },
    {
        "id": "n3",
        "title": "Model Retraining Synced",
        "desc": "XGBoost-RouteNet v2.4 achieved 96.4% ETA accuracy on last 24h deliveries.",
        "time": "1h ago",
        "type": "success",
    },
]


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _compute_kpis(orders: list[dict]) -> dict:
    total = len(orders)
    delivered = sum(1 for o in orders if o["stage"] == "Delivered")
    delayed = sum(1 for o in orders if o["is_delayed"])
    active = sum(1 for o in orders if o["stage"] != "Delivered")
    on_time_rate = round(((total - delayed) / total) * 100, 1) if total else 100.0
    avg_confidence = (
        round(sum(o["ai_confidence"] for o in orders) / total, 1) if total else 95.0
    )
    return {
        "total_orders": total,
        "active_deliveries": active,
        "delivered_orders": delivered,
        "delayed_orders": delayed,
        "on_time_rate": on_time_rate,
        "avg_ai_confidence": avg_confidence,
        "km_saved_today": 148.6,
    }


def _run_ai_prediction(payload: dict) -> dict:
    origin = payload.get("origin", "Chennai Central Hub")
    destination = payload.get("destination", "T. Nagar, Chennai")
    carrier = payload.get("carrier", "SwiftAir Express")
    weather = payload.get("weather", "Clear")
    traffic = payload.get("traffic", "Moderate")
    weight_kg = float(payload.get("weight_kg", 3.5) or 3.5)
    dispatch_hour = int(payload.get("dispatch_hour", 10) or 10)

    o_coords = HUBS.get(origin, (13.0827, 80.2707))
    d_coords = DESTINATION_CITIES.get(destination, (13.0418, 80.2341))
    custom_distance = payload.get("distance_km")
    if custom_distance not in (None, "", 0, "0"):
        distance_km = float(custom_distance)
    else:
        straight_km = _haversine_km(o_coords[0], o_coords[1], d_coords[0], d_coords[1])
        distance_km = round(max(4.5, straight_km * 1.24), 1)

    weather_factor = {
        "Clear": 1.0,
        "Cloudy": 1.06,
        "Light Rain": 1.18,
        "Heavy Rain": 1.42,
        "Fog / Haze": 1.26,
    }.get(weather, 1.0)

    traffic_factor = {
        "Low": 0.95,
        "Moderate": 1.12,
        "High": 1.32,
        "Traffic Surge": 1.48,
    }.get(traffic, 1.1)

    carrier_speed_kmh = {
        "SwiftAir Express": 44.0,
        "BlueDart Prime": 41.0,
        "XpressBees Pro": 36.0,
        "Delhivery Freight": 32.0,
    }.get(carrier, 38.0)

    peak_penalty = 1.14 if dispatch_hour in (8, 9, 10, 17, 18, 19, 20) else 1.0
    handling_hours = 3.5 + (weight_kg * 0.28)
    transit_hours = (distance_km / carrier_speed_kmh) * weather_factor * traffic_factor * peak_penalty
    predicted_eta_hours = round(handling_hours + transit_hours, 1)

    # Compute delay risk score (0-100)
    risk_distance = max(2.0, min(28, round(distance_km * 0.06, 1)))
    risk_weather = {
        "Clear": 4,
        "Cloudy": 10,
        "Light Rain": 20,
        "Heavy Rain": 36,
        "Fog / Haze": 24,
    }.get(weather, 8)
    risk_traffic = {
        "Low": 5,
        "Moderate": 16,
        "High": 28,
        "Traffic Surge": 35,
    }.get(traffic, 14)
    risk_weight = min(12, round(weight_kg * 0.8, 1))
    risk_peak = 9 if peak_penalty > 1.0 else 3

    delay_risk_score = int(
        min(96, max(6, round(risk_distance + risk_weather + risk_traffic + risk_weight + risk_peak)))
    )
    risk_level = (
        "High" if delay_risk_score >= 65 else "Medium" if delay_risk_score >= 35 else "Low"
    )
    confidence = round(max(81.5, 98.2 - (delay_risk_score * 0.14)), 1)
    optimized_km_saved = round(distance_km * 0.14, 1)
    eta_dt = datetime.now() + timedelta(hours=predicted_eta_hours)

    return {
        "origin": origin,
        "destination": destination,
        "distance_km": distance_km,
        "predicted_eta_hours": predicted_eta_hours,
        "estimated_arrival": eta_dt.strftime("%d %b %Y, %I:%M %p"),
        "delay_risk_score": delay_risk_score,
        "risk_level": risk_level,
        "ai_confidence": confidence,
        "optimized_km_saved": optimized_km_saved,
        "recommended_action": (
            "Auto-reroute via secondary bypass corridor & trigger proactive SMS alert"
            if risk_level == "High"
            else "Maintain priority dispatch window with dynamic hub handoff"
            if risk_level == "Medium"
            else "Optimal route confirmed — dispatch on standard SLA schedule"
        ),
        "feature_contributions": [
            {"feature": "Traffic Congestion", "impact": round(risk_traffic, 1)},
            {"feature": "Weather Severity", "impact": round(risk_weather, 1)},
            {"feature": "Route Distance", "impact": round(risk_distance, 1)},
            {"feature": "Payload Weight", "impact": round(risk_weight, 1)},
            {"feature": "Dispatch Peak Window", "impact": round(risk_peak, 1)},
        ],
    }


@app.route("/")
@app.route("/home")
@app.route("/dashboard")
@app.route("/orders")
@app.route("/analytics")
@app.route("/prediction")
@app.route("/settings")
def workspace_page():
    path = request.path.strip("/")
    initial_page = path if path in {"home", "dashboard", "orders", "analytics", "prediction", "settings"} else "dashboard"
    if request.path == "/":
        initial_page = "home"
    return render_template(
        "index.html",
        initial_page=initial_page,
        hubs=list(HUBS.keys()),
        destinations=list(DESTINATION_CITIES.keys()),
        stages=STAGES,
    )


@app.route("/tracking")
@app.route("/tracking/<order_id>")
def tracking_page(order_id: str | None = None):
    query_id = (order_id or request.args.get("order_id") or ORDERS[0]["order_id"]).upper()
    return render_template(
        "tracking.html",
        initial_order_id=query_id,
        sample_order_ids=[o["order_id"] for o in ORDERS[:8]],
        stages=STAGES,
    )


@app.route("/api/overview", methods=["GET"])
def api_overview():
    kpis = _compute_kpis(ORDERS)
    risk_counts = {
        "Low": sum(1 for o in ORDERS if o["risk_level"] == "Low"),
        "Medium": sum(1 for o in ORDERS if o["risk_level"] == "Medium"),
        "High": sum(1 for o in ORDERS if o["risk_level"] == "High"),
    }
    stage_counts = {s: sum(1 for o in ORDERS if o["stage"] == s) for s in STAGES}
    return jsonify(
        {
            "kpis": kpis,
            "notifications": NOTIFICATIONS,
            "recent_orders": ORDERS[:8],
            "risk_distribution": risk_counts,
            "stage_distribution": stage_counts,
            "performance_series": {
                "labels": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                "on_time": [142, 158, 165, 151, 179, 194, 186],
                "delayed": [11, 9, 14, 18, 12, 8, 9],
                "ai_accuracy": [94.8, 95.3, 95.1, 95.8, 96.2, 96.7, 96.4],
            },
            "prediction_history": PREDICTION_HISTORY[:6],
        }
    )


@app.route("/api/orders", methods=["GET"])
def api_get_orders():
    q = request.args.get("q", "").strip().lower()
    stage = request.args.get("stage", "All")
    risk = request.args.get("risk", "All")

    filtered = ORDERS
    if stage != "All":
        filtered = [o for o in filtered if o["stage"] == stage]
    if risk != "All":
        filtered = [o for o in filtered if o["risk_level"] == risk]
    if q:
        filtered = [
            o
            for o in filtered
            if q in o["order_id"].lower()
            or q in o["customer"].lower()
            or q in o["destination"].lower()
            or q in o["origin"].lower()
            or q in o["carrier"].lower()
        ]
    return jsonify({"orders": filtered, "kpis": _compute_kpis(ORDERS)})


@app.route("/api/orders", methods=["POST"])
def api_create_order():
    data = request.get_json(silent=True) or {}
    customer = (data.get("customer") or "").strip()
    origin = data.get("origin") or "Chennai Central Hub"
    destination = data.get("destination") or "T. Nagar, Chennai"
    carrier = data.get("carrier") or "SwiftAir Express"
    weather = data.get("weather") or "Clear"
    weight_kg = float(data.get("weight_kg") or 2.5)
    stage = data.get("stage") or "Order Placed"
    if stage not in STAGES:
        stage = "Order Placed"

    if not customer:
        return jsonify({"error": "Customer name is required."}), 400

    next_num = 1042 + len(ORDERS)
    order_id = f"ORD-{next_num}"
    prediction = _run_ai_prediction(
        {
            "origin": origin,
            "destination": destination,
            "carrier": carrier,
            "weather": weather,
            "traffic": "High" if weather == "Heavy Rain" else "Moderate",
            "weight_kg": weight_kg,
            "dispatch_hour": datetime.now().hour,
        }
    )

    stage_idx = STAGES.index(stage)
    now_dt = datetime.now()
    o_lat, o_lon = HUBS.get(origin, (13.0827, 80.2707))
    d_lat, d_lon = DESTINATION_CITIES.get(destination, (13.0418, 80.2341))
    mid_lat = round((o_lat + d_lat) / 2 + 0.015, 4)
    mid_lon = round((o_lon + d_lon) / 2 - 0.014, 4)
    frac = [0.05, 0.25, 0.55, 0.82, 1.0][stage_idx]

    new_order = {
        "order_id": order_id,
        "customer": customer,
        "origin": origin,
        "destination": destination,
        "stage": stage,
        "stage_index": stage_idx,
        "is_delayed": prediction["risk_level"] == "High",
        "eta_hours": prediction["predicted_eta_hours"],
        "eta_formatted": prediction["estimated_arrival"],
        "created_at": now_dt.strftime("%d %b %Y, %I:%M %p"),
        "distance_km": prediction["distance_km"],
        "risk_level": prediction["risk_level"],
        "delay_risk_score": prediction["delay_risk_score"],
        "ai_confidence": prediction["ai_confidence"],
        "carrier": carrier,
        "weight_kg": weight_kg,
        "weather": weather,
        "origin_coords": [o_lat, o_lon],
        "current_coords": [
            round(o_lat + (d_lat - o_lat) * frac, 4),
            round(o_lon + (d_lon - o_lon) * frac, 4),
        ],
        "dest_coords": [d_lat, d_lon],
        "waypoints": [[o_lat, o_lon], [mid_lat, mid_lon], [d_lat, d_lon]],
        "timeline": _build_timeline(stage_idx, now_dt, origin, destination),
    }
    ORDERS.insert(0, new_order)
    return jsonify({"order": new_order, "kpis": _compute_kpis(ORDERS)}), 201


@app.route("/api/orders/<order_id>/status", methods=["PATCH"])
def api_update_order_status(order_id: str):
    data = request.get_json(silent=True) or {}
    new_stage = data.get("stage")
    if new_stage not in STAGES:
        return jsonify({"error": "Invalid delivery stage."}), 400

    order = next((o for o in ORDERS if o["order_id"].upper() == order_id.upper()), None)
    if not order:
        return jsonify({"error": "Order not found."}), 404

    stage_idx = STAGES.index(new_stage)
    order["stage"] = new_stage
    order["stage_index"] = stage_idx
    if new_stage == "Delivered":
        order["is_delayed"] = False
    frac = [0.05, 0.25, 0.55, 0.82, 1.0][stage_idx]
    o_lat, o_lon = order["origin_coords"]
    d_lat, d_lon = order["dest_coords"]
    order["current_coords"] = [
        round(o_lat + (d_lat - o_lat) * frac, 4),
        round(o_lon + (d_lon - o_lon) * frac, 4),
    ]
    order["timeline"] = _build_timeline(
        stage_idx, datetime.now() - timedelta(hours=14), order["origin"], order["destination"]
    )
    return jsonify({"order": order, "kpis": _compute_kpis(ORDERS)})


@app.route("/api/tracking/<order_id>", methods=["GET"])
def api_tracking(order_id: str):
    order = next((o for o in ORDERS if o["order_id"].upper() == order_id.strip().upper()), None)
    if not order:
        return (
            jsonify(
                {
                    "error": f"Order '{order_id}' was not found.",
                    "available_ids": [o["order_id"] for o in ORDERS[:8]],
                }
            ),
            404,
        )
    return jsonify({"order": order, "stages": STAGES})


@app.route("/api/analytics", methods=["GET"])
def api_analytics():
    carriers = ["SwiftAir Express", "BlueDart Prime", "XpressBees Pro", "Delhivery Freight"]
    carrier_stats = []
    for c in carriers:
        subset = [o for o in ORDERS if o["carrier"] == c]
        count = len(subset)
        delayed = sum(1 for o in subset if o["is_delayed"])
        on_time = round(((count - delayed) / count) * 100, 1) if count else 100.0
        avg_conf = round(sum(o["ai_confidence"] for o in subset) / count, 1) if count else 95.0
        carrier_stats.append(
            {
                "carrier": c,
                "shipments": count,
                "on_time_pct": on_time,
                "avg_confidence": avg_conf,
                "delayed": delayed,
            }
        )

    hub_volumes = {}
    for o in ORDERS:
        hub_name = o["origin"].replace(" Hub", "")
        hub_volumes[hub_name] = hub_volumes.get(hub_name, 0) + 1

    return jsonify(
        {
            "carrier_stats": carrier_stats,
            "hub_volumes": {
                "labels": list(hub_volumes.keys()),
                "counts": list(hub_volumes.values()),
            },
            "hourly_dispatch": {
                "labels": ["06:00", "09:00", "12:00", "15:00", "18:00", "21:00"],
                "actual_hours": [14.2, 16.8, 15.1, 18.4, 21.6, 15.9],
                "predicted_hours": [14.5, 16.4, 15.3, 18.0, 21.1, 16.2],
            },
            "model_metrics": {
                "mae_hours": 1.18,
                "rmse_hours": 1.64,
                "r2_score": 0.942,
                "f1_delay_classifier": 0.931,
            },
        }
    )


@app.route("/api/predict", methods=["POST"])
def api_predict():
    payload = request.get_json(silent=True) or {}
    result = _run_ai_prediction(payload)
    entry = {
        "id": f"PRD-{904 + len(PREDICTION_HISTORY)}",
        "route": f"{result['origin']} → {result['destination']}",
        "distance_km": result["distance_km"],
        "predicted_eta": f"{result['predicted_eta_hours']} hrs",
        "delay_risk": result["delay_risk_score"],
        "risk_level": result["risk_level"],
        "confidence": result["ai_confidence"],
        "timestamp": datetime.now().strftime("%I:%M %p"),
    }
    PREDICTION_HISTORY.insert(0, entry)
    return jsonify({"prediction": result, "history": PREDICTION_HISTORY[:8]})


@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        for key in SETTINGS:
            if key in data:
                SETTINGS[key] = data[key]
        return jsonify({"settings": SETTINGS, "status": "saved"})
    return jsonify({"settings": SETTINGS})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
