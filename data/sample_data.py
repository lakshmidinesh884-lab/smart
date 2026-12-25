from __future__ import annotations

from datetime import datetime, timedelta

STAGES = [
    "Order Placed",
    "Processing",
    "Shipped",
    "Out for Delivery",
    "Delivered",
]

HUBS = {
    "Chennai Central Hub": (13.0827, 80.2707),
    "Bengaluru Electronic City": (12.8452, 77.6602),
    "Hyderabad Gachibowli": (17.4401, 78.3489),
    "Mumbai Bhiwandi Hub": (19.2813, 73.0483),
    "Pune Hinjewadi Hub": (18.5913, 73.7389),
    "Coimbatore Logistics Park": (11.0168, 76.9558),
    "Kochi Ernakulam Hub": (9.9312, 76.2673),
    "Delhi NCR Gurgaon Hub": (28.4595, 77.0266),
    "Madurai South Hub": (9.9252, 78.1198),
    "Tiruchirappalli Hub": (10.7905, 78.7047),
}

DESTINATION_CITIES = {
    "T. Nagar, Chennai": (13.0418, 80.2341),
    "Adyar, Chennai": (13.0012, 80.2565),
    "Velachery, Chennai": (12.9815, 80.2180),
    "Indiranagar, Bengaluru": (12.9784, 77.6408),
    "Whitefield, Bengaluru": (12.9698, 77.7500),
    "Banjara Hills, Hyderabad": (17.4156, 78.4347),
    "Andheri West, Mumbai": (19.1364, 72.8296),
    "Kothrud, Pune": (18.5074, 73.8077),
    "RS Puram, Coimbatore": (11.0086, 76.9497),
    "Edappally, Kochi": (10.0261, 76.3125),
    "Cyber City, Gurugram": (28.4950, 77.0895),
    "Anna Nagar, Madurai": (9.9261, 78.1450),
}


def _build_timeline(stage_idx: int, created_dt: datetime, origin: str, dest: str) -> list[dict]:
    """Build realistic stage-by-stage timeline events up to the active stage."""
    descriptions = [
        f"Order confirmed and telemetry initialized at {origin}",
        f"AI route optimizer assigned carrier & packed parcel",
        f"Dispatched via regional express corridor toward {dest}",
        f"Assigned to last-mile courier; live GPS beacon active",
        f"Delivered safely with digital proof-of-delivery",
    ]
    offsets_hours = [0, 3, 11, 22, 27]
    timeline = []
    for idx, stage in enumerate(STAGES):
        completed = idx <= stage_idx
        event_time = (created_dt + timedelta(hours=offsets_hours[idx])).strftime(
            "%d %b %Y, %I:%M %p"
        )
        timeline.append(
            {
                "stage": stage,
                "completed": completed,
                "current": idx == stage_idx,
                "timestamp": event_time if completed else "Pending",
                "detail": descriptions[idx],
            }
        )
    return timeline


def get_initial_orders() -> list[dict]:
    """Return realistic sample delivery orders with route waypoints & AI predictions."""
    base_now = datetime(2026, 12, 4, 10, 30)

    raw_orders = [
        ("ORD-1042", "Aarav Krishnamurthy", "Chennai Central Hub", "T. Nagar, Chennai", "Out for Delivery", False, 14, 12.4, "Low", 97.2, "SwiftAir Express", 2.4, "Clear"),
        ("ORD-1043", "Priya Venkatesh", "Bengaluru Electronic City", "Indiranagar, Bengaluru", "Delivered", False, 12, 21.8, "Low", 98.1, "BlueDart Prime", 1.8, "Clear"),
        ("ORD-1044", "Karthik Subramanian", "Mumbai Bhiwandi Hub", "Andheri West, Mumbai", "Shipped", True, 42, 34.5, "High", 88.4, "Delhivery Freight", 8.2, "Heavy Rain"),
        ("ORD-1045", "Divya Narayanan", "Chennai Central Hub", "Velachery, Chennai", "Out for Delivery", False, 18, 16.2, "Low", 96.5, "SwiftAir Express", 3.1, "Clear"),
        ("ORD-1046", "Rohan Deshmukh", "Pune Hinjewadi Hub", "Kothrud, Pune", "Delivered", False, 10, 14.9, "Low", 97.8, "XpressBees Pro", 1.2, "Clear"),
        ("ORD-1047", "Sneha Balasubramanian", "Hyderabad Gachibowli", "Banjara Hills, Hyderabad", "Processing", False, 30, 15.6, "Medium", 92.3, "BlueDart Prime", 4.5, "Cloudy"),
        ("ORD-1048", "Vikram Aditya", "Chennai Central Hub", "Whitefield, Bengaluru", "Shipped", True, 58, 342.0, "High", 84.7, "Delhivery Freight", 12.0, "Traffic Surge"),
        ("ORD-1049", "Ananya Iyer", "Coimbatore Logistics Park", "RS Puram, Coimbatore", "Delivered", False, 9, 8.7, "Low", 98.6, "SwiftAir Express", 0.9, "Clear"),
        ("ORD-1050", "Meera Chandrasekar", "Kochi Ernakulam Hub", "Edappally, Kochi", "Out for Delivery", False, 15, 11.4, "Low", 95.9, "XpressBees Pro", 2.1, "Light Rain"),
        ("ORD-1051", "Arjun Malhotra", "Delhi NCR Gurgaon Hub", "Cyber City, Gurugram", "Order Placed", False, 24, 9.8, "Medium", 93.4, "BlueDart Prime", 3.6, "Fog / Haze"),
        ("ORD-1052", "Nithya Ramesh", "Madurai South Hub", "Anna Nagar, Madurai", "Delivered", False, 11, 7.2, "Low", 98.9, "SwiftAir Express", 1.5, "Clear"),
        ("ORD-1053", "Siddharth Menon", "Mumbai Bhiwandi Hub", "Kothrud, Pune", "Shipped", True, 52, 164.0, "High", 86.2, "Delhivery Freight", 9.8, "Heavy Rain"),
        ("ORD-1054", "Keerthana Raj", "Tiruchirappalli Hub", "Adyar, Chennai", "Out for Delivery", False, 28, 326.0, "Medium", 91.8, "BlueDart Prime", 5.4, "Clear"),
        ("ORD-1055", "Harishankar Pillai", "Bengaluru Electronic City", "Whitefield, Bengaluru", "Delivered", False, 13, 24.3, "Low", 97.4, "XpressBees Pro", 2.0, "Clear"),
        ("ORD-1056", "Lakshmi Sundaram", "Chennai Central Hub", "Adyar, Chennai", "Processing", False, 19, 13.1, "Low", 95.1, "SwiftAir Express", 1.9, "Clear"),
        ("ORD-1057", "Nikhil Kapoor", "Delhi NCR Gurgaon Hub", "Cyber City, Gurugram", "Delivered", False, 10, 8.4, "Low", 98.3, "BlueDart Prime", 1.1, "Clear"),
        ("ORD-1058", "Pavithra Gopal", "Hyderabad Gachibowli", "Indiranagar, Bengaluru", "Out for Delivery", True, 49, 574.0, "High", 87.9, "Delhivery Freight", 7.6, "Traffic Surge"),
        ("ORD-1059", "Varun Krishnan", "Coimbatore Logistics Park", "Edappally, Kochi", "Delivered", False, 20, 189.0, "Low", 96.1, "XpressBees Pro", 4.0, "Clear"),
    ]

    orders = []
    for idx, item in enumerate(raw_orders):
        (
            order_id,
            customer,
            origin,
            destination,
            stage,
            is_delayed,
            eta_hours,
            distance_km,
            risk_level,
            confidence,
            carrier,
            weight_kg,
            weather,
        ) = item
        stage_idx = STAGES.index(stage)
        created_dt = base_now - timedelta(hours=18 + (idx * 3))
        eta_dt = created_dt + timedelta(hours=eta_hours)

        origin_lat, origin_lon = HUBS[origin]
        dest_lat, dest_lon = DESTINATION_CITIES[destination]
        mid_lat = round((origin_lat + dest_lat) / 2 + 0.018, 4)
        mid_lon = round((origin_lon + dest_lon) / 2 - 0.015, 4)

        progress_fraction = [0.05, 0.25, 0.55, 0.82, 1.0][stage_idx]
        curr_lat = round(origin_lat + (dest_lat - origin_lat) * progress_fraction, 4)
        curr_lon = round(origin_lon + (dest_lon - origin_lon) * progress_fraction, 4)

        delay_score = (
            78 if risk_level == "High" else 44 if risk_level == "Medium" else 14
        ) + (idx % 9)

        orders.append(
            {
                "order_id": order_id,
                "customer": customer,
                "origin": origin,
                "destination": destination,
                "stage": stage,
                "stage_index": stage_idx,
                "is_delayed": is_delayed,
                "eta_hours": eta_hours,
                "eta_formatted": eta_dt.strftime("%d %b %Y, %I:%M %p"),
                "created_at": created_dt.strftime("%d %b %Y, %I:%M %p"),
                "distance_km": distance_km,
                "risk_level": risk_level,
                "delay_risk_score": min(96, delay_score),
                "ai_confidence": confidence,
                "carrier": carrier,
                "weight_kg": weight_kg,
                "weather": weather,
                "origin_coords": [origin_lat, origin_lon],
                "current_coords": [curr_lat, curr_lon],
                "dest_coords": [dest_lat, dest_lon],
                "waypoints": [
                    [origin_lat, origin_lon],
                    [mid_lat, mid_lon],
                    [dest_lat, dest_lon],
                ],
                "timeline": _build_timeline(stage_idx, created_dt, origin, destination),
            }
        )

    return orders


def get_initial_settings() -> dict:
    return {
        "model_version": "XGBoost-RouteNet v2.4 (Ensemble)",
        "sla_threshold_hours": 36,
        "delay_alert_threshold": 65,
        "auto_reroute": True,
        "weather_telemetry": True,
        "traffic_feed": True,
        "email_alerts": True,
        "slack_webhook": True,
        "workspace_name": "Lakshmi Smart Delivery AI",
        "region": "Asia-South (India)",
    }
