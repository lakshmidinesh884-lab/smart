let mapInstance = null;
let routeLayers = null;

function statusPill(stage, isDelayed) {
  if (isDelayed && stage !== "Delivered") {
    return `<span class="badge badge-danger" style="font-size:13px;padding:6px 12px;">⚠ ${stage} (Delay Risk)</span>`;
  }
  const map = {
    "Order Placed": "badge-info",
    Processing: "badge-warning",
    Shipped: "badge-purple",
    "Out for Delivery": "badge-purple",
    Delivered: "badge-success",
  };
  return `<span class="badge ${map[stage] || "badge-info"}" style="font-size:13px;padding:6px 12px;">${stage}</span>`;
}

function initMap() {
  if (mapInstance) return;
  mapInstance = L.map("tracking-map").setView([13.04, 80.23], 10);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(mapInstance);
  routeLayers = L.layerGroup().addTo(mapInstance);
}

function renderMap(order) {
  initMap();
  routeLayers.clearLayers();

  const origin = order.origin_coords;
  const current = order.current_coords;
  const dest = order.dest_coords;

  // Completed leg (solid navy/purple)
  L.polyline([origin, current], {
    color: "#6d28d9",
    weight: 5,
    opacity: 0.9,
  }).addTo(routeLayers);

  // Remaining leg (dashed navy)
  if (order.stage !== "Delivered") {
    L.polyline([current, dest], {
      color: "#1e3a8a",
      weight: 4,
      dashArray: "8, 8",
      opacity: 0.75,
    }).addTo(routeLayers);
  }

  const originIcon = L.divIcon({
    className: "",
    html: `<div style="width:16px;height:16px;border-radius:50%;background:#0f172a;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

  const liveIcon = L.divIcon({
    className: "",
    html: `<div style="width:22px;height:22px;border-radius:50%;background:#7c3aed;border:3px solid #fff;box-shadow:0 0 0 6px rgba(124,58,237,0.28);"></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

  const destIcon = L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:50%;background:#10b981;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

  L.marker(origin, { icon: originIcon })
    .bindPopup(`<b>Origin Hub:</b><br>${order.origin}`)
    .addTo(routeLayers);

  L.marker(current, { icon: liveIcon })
    .bindPopup(`<b>Live Parcel Location</b><br>Status: ${order.stage}<br>Order: ${order.order_id}`)
    .addTo(routeLayers)
    .openPopup();

  L.marker(dest, { icon: destIcon })
    .bindPopup(`<b>Delivery Destination:</b><br>${order.destination}`)
    .addTo(routeLayers);

  const bounds = L.latLngBounds([origin, current, dest]);
  mapInstance.fitBounds(bounds, { padding: [45, 45], maxZoom: 13 });
}

function renderTrackingOrder(order) {
  document.getElementById("trackingErrorBox").style.display = "none";
  document.getElementById("trackingResultPanel").style.display = "block";

  document.getElementById("trkOrderId").textContent = order.order_id;
  document.getElementById("trkCustomer").textContent = `Recipient: ${order.customer}`;
  document.getElementById("trkStatusBadge").innerHTML = statusPill(order.stage, order.is_delayed);
  document.getElementById("trkCarrier").textContent = `Carrier: ${order.carrier} • ${order.weight_kg} kg`;
  document.getElementById("trkEta").textContent = order.eta_formatted;
  document.getElementById("trkConfidence").textContent = `AI Confidence: ${order.ai_confidence}%`;
  document.getElementById("trkLocation").textContent = order.destination;
  document.getElementById("trkDistance").textContent = `From ${order.origin} (${order.distance_km} km)`;
  document.getElementById("trkCorridorLabel").textContent = `${order.origin} → ${order.destination}`;
  document.getElementById("trkWeatherBadge").textContent = `Weather: ${order.weather}`;

  const riskBadge = document.getElementById("trkRiskBadge");
  riskBadge.textContent = `Delay Risk: ${order.risk_level} (${order.delay_risk_score}%)`;
  riskBadge.className = `badge ${
    order.risk_level === "High"
      ? "badge-danger"
      : order.risk_level === "Medium"
      ? "badge-warning"
      : "badge-success"
  }`;

  // 5-stage horizontal stepper
  const stepper = document.getElementById("stepperContainer");
  stepper.innerHTML = order.timeline
    .map((step, i) => {
      const cls = step.current ? "done current" : step.completed ? "done" : "";
      const icon = step.completed && !step.current ? "✓" : i + 1;
      return `
        <div class="step-item ${cls}">
          <div class="step-circle">${icon}</div>
          <div>
            <div class="step-label">${step.stage}</div>
            <div class="step-time">${step.timestamp}</div>
          </div>
        </div>`;
    })
    .join("");

  // Timeline details
  document.getElementById("timelineLog").innerHTML = order.timeline
    .map(
      (step) => `
      <div class="insight-row" style="${step.current ? "border-color:var(--purple-500);background:var(--purple-50);" : ""}">
        <div class="insight-head">
          <span>${step.stage}</span>
          <span class="mono" style="font-size:11.5px;color:var(--text-muted);">${step.timestamp}</span>
        </div>
        <div style="font-size:12.5px;color:var(--navy-600);">${step.detail}</div>
      </div>`
    )
    .join("");

  renderMap(order);
}

async function fetchTracking(orderId) {
  const cleaned = orderId.trim().toUpperCase();
  if (!cleaned) return;
  document.getElementById("trackingOrderInput").value = cleaned;

  const url = new URL(window.location.href);
  url.searchParams.set("order_id", cleaned);
  window.history.replaceState({}, "", url.toString());

  const res = await fetch(`/api/tracking/${encodeURIComponent(cleaned)}`);
  const data = await res.json();

  if (!res.ok) {
    document.getElementById("trackingResultPanel").style.display = "none";
    const errBox = document.getElementById("trackingErrorBox");
    errBox.style.display = "block";
    errBox.innerHTML = `<strong>${data.error}</strong> Try one of the sample Order IDs above (e.g. <code>ORD-1042</code>).`;
    return;
  }

  renderTrackingOrder(data.order);
}

document.addEventListener("DOMContentLoaded", () => {
  const initialOrder = document.body.dataset.initialOrder || "ORD-1042";

  document.getElementById("trackingSearchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    fetchTracking(document.getElementById("trackingOrderInput").value);
  });

  document.querySelectorAll(".sample-chip[data-order]").forEach((chip) => {
    chip.addEventListener("click", () => fetchTracking(chip.dataset.order));
  });

  fetchTracking(initialOrder);
});
