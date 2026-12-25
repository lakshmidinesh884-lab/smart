# Lakshmi — Smart Delivery Prediction & Tracking Platform

An AI-powered logistics & smart delivery prediction SaaS web application built with **Python (Flask)**, **HTML5**, **CSS3**, **JavaScript**, **Chart.js**, and **Leaflet.js**.

## Key Features

- **Modern SaaS Workspace:** Responsive white, navy blue, and purple UI with a collapsible left sidebar, top global search (`Ctrl + K`), notifications dropdown, and profile menu.
- **Operations Dashboard:** Real-time KPIs (`Total Orders`, `Active Deliveries`, `Delivered Orders`, `Delayed Orders`), 7-day SLA performance charts, and ML delay-risk breakdown.
- **Orders Management:** Live search, stage and risk-level filtering, stage updates, new order creation with automatic AI scoring, and CSV export.
- **Analytics & AI ETA Predictor:** Carrier SLA benchmarks, regression/classifier metrics, interactive ETA & delay risk simulator (`0–100%`), and feature attribution chart.
- **Independent Tracking Portal (`/tracking`):** Dedicated bottom-sidebar button opening a standalone tracking page with Order ID search, 5-stage progress pipeline (*Order Placed → Processing → Shipped → Out for Delivery → Delivered*), and interactive **Leaflet / OpenStreetMap** route map.

## Screenshots

![Dashboard](linkedin_photos/1_dashboard.png)
![Live Tracking Route Map](linkedin_photos/2_tracking_route_map.png)

## Tech Stack

- **Backend:** Python, Flask
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Charts & Maps:** Chart.js, Leaflet.js (OpenStreetMap)

## Project Structure

```text
smart_delivery_ai/
├── app.py
├── requirements.txt
├── data/
│   └── sample_data.py
├── linkedin_photos/
│   ├── 1_dashboard.png
│   └── 2_tracking_route_map.png
├── static/
│   ├── css/styles.css
│   └── js/
│       ├── app.js
│       └── tracking.js
└── templates/
    ├── index.html
    └── tracking.html
```

## Quick Start

```bash
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000/dashboard` (or `http://localhost:5000/tracking`) in your browser.
