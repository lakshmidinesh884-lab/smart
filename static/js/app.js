const PAGE_META = {
  home: {
    title: "Home",
    sub: "AI-Powered Smart Delivery & ETA Prediction Suite",
  },
  dashboard: {
    title: "Dashboard",
    sub: "Live KPIs, delivery performance charts & prediction analytics",
  },
  orders: {
    title: "Orders",
    sub: "Search, filter, update stages & manage shipment telemetry",
  },
  analytics: {
    title: "Analytics",
    sub: "Carrier SLA benchmarks & ML regression evaluation metrics",
  },
  prediction: {
    title: "AI Prediction",
    sub: "Simulate shipment ETA, delay risk & feature attributions",
  },
  settings: {
    title: "Settings",
    sub: "Configure forecasting models, thresholds & automated alerts",
  },
};

const STAGES = [
  "Order Placed",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

let cachedOverview = null;
let cachedOrders = [];
let charts = {};

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

function stageBadge(stage, isDelayed) {
  if (isDelayed && stage !== "Delivered") {
    return `<span class="badge badge-danger">⚠ ${stage} (Delayed)</span>`;
  }
  const map = {
    "Order Placed": "badge-info",
    Processing: "badge-warning",
    Shipped: "badge-purple",
    "Out for Delivery": "badge-purple",
    Delivered: "badge-success",
  };
  return `<span class="badge ${map[stage] || "badge-info"}">${stage}</span>`;
}

function riskBadge(level, score) {
  const cls =
    level === "High"
      ? "badge-danger"
      : level === "Medium"
      ? "badge-warning"
      : "badge-success";
  return `<span class="badge ${cls}">${level}${score !== undefined ? ` (${score}%)` : ""}</span>`;
}

function navigateTo(page, push = true) {
  if (!PAGE_META[page]) page = "home";

  document.querySelectorAll(".page-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `page-${page}`);
  });
  document.querySelectorAll(".nav-btn[data-page]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === page);
  });

  document.getElementById("topbarPageTitle").textContent = PAGE_META[page].title;
  document.getElementById("topbarPageSub").textContent = PAGE_META[page].sub;

  if (push) {
    const targetUrl = page === "home" ? "/" : `/${page}`;
    window.history.pushState({ page }, "", targetUrl);
  }

  closeMobileSidebar();

  if (page === "analytics") loadAnalytics();
  if (page === "orders") loadOrders();
  if (page === "settings") loadSettings();
}

function closeMobileSidebar() {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebarOverlay").classList.remove("open");
}

async function loadOverview() {
  const res = await fetch("/api/overview");
  const data = await res.json();
  cachedOverview = data;

  const { kpis, recent_orders, notifications, risk_distribution, performance_series, prediction_history } = data;
  document.getElementById("kpiTotal").textContent = kpis.total_orders;
  document.getElementById("kpiActive").textContent = kpis.active_deliveries;
  document.getElementById("kpiDelivered").textContent = kpis.delivered_orders;
  document.getElementById("kpiDelayed").textContent = kpis.delayed_orders;
  document.getElementById("kpiOnTimeTrend").textContent = `${kpis.on_time_rate}% on-time SLA`;
  document.getElementById("homeActiveCount").textContent = kpis.active_deliveries;
  document.getElementById("sidebarOrdersCount").textContent = kpis.total_orders;

  document.getElementById("dashAvgConf").textContent = `${kpis.avg_ai_confidence}%`;
  document.getElementById("dashConfBar").style.width = `${kpis.avg_ai_confidence}%`;
  document.getElementById("dashOnTime").textContent = `${kpis.on_time_rate}%`;
  document.getElementById("dashOnTimeBar").style.width = `${kpis.on_time_rate}%`;

  renderNotifications(notifications);
  renderHomeFeed(recent_orders.slice(0, 5));
  renderRecentOrders(recent_orders);
  renderPredictionHistory(prediction_history);
  renderDashboardCharts(performance_series, risk_distribution);
}

function renderNotifications(items) {
  const list = document.getElementById("notifList");
  document.getElementById("notifCount").textContent = items.length;
  list.innerHTML = items
    .map(
      (n) => `
      <div class="notif-item">
        <div class="notif-title">${n.title}</div>
        <div class="notif-desc">${n.desc}</div>
        <div class="notif-time">${n.time}</div>
      </div>`
    )
    .join("");
}

function renderHomeFeed(orders) {
  const tbody = document.getElementById("homeFeedBody");
  tbody.innerHTML = orders
    .map(
      (o) => `
      <tr>
        <td class="mono" style="font-weight:700;color:var(--navy-900);">${o.order_id}</td>
        <td>${o.customer}</td>
        <td>${o.origin.replace(" Hub", "")} → ${o.destination}</td>
        <td>${stageBadge(o.stage, o.is_delayed)}</td>
        <td>${o.eta_formatted}</td>
        <td>${riskBadge(o.risk_level, o.delay_risk_score)}</td>
        <td><a class="btn btn-secondary btn-sm" href="/tracking?order_id=${o.order_id}">Track</a></td>
      </tr>`
    )
    .join("");
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById("recentOrdersBody");
  tbody.innerHTML = orders
    .map(
      (o) => `
      <tr>
        <td class="mono" style="font-weight:700;">${o.order_id}</td>
        <td>${o.customer}</td>
        <td>${o.origin.replace(" Hub", "")} → ${o.destination.split(",")[0]}</td>
        <td>${o.carrier}</td>
        <td>${stageBadge(o.stage, o.is_delayed)}</td>
        <td style="white-space:nowrap;">${o.eta_formatted}</td>
        <td>${riskBadge(o.risk_level, o.delay_risk_score)}</td>
        <td><a class="btn btn-primary btn-sm" href="/tracking?order_id=${o.order_id}">Track</a></td>
      </tr>`
    )
    .join("");
}

function renderDashboardCharts(series, riskDist) {
  const perfCtx = document.getElementById("perfTrendChart");
  if (charts.perf) charts.perf.destroy();
  charts.perf = new Chart(perfCtx, {
    type: "bar",
    data: {
      labels: series.labels,
      datasets: [
        {
          label: "On-Time Deliveries",
          data: series.on_time,
          backgroundColor: "#1e3a8a",
          borderRadius: 6,
        },
        {
          label: "Delayed Orders",
          data: series.delayed,
          backgroundColor: "#7c3aed",
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top", labels: { boxWidth: 12, usePointStyle: true } },
      },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: "#f1f5f9" } },
      },
    },
  });

  const riskCtx = document.getElementById("riskDonutChart");
  if (charts.risk) charts.risk.destroy();
  charts.risk = new Chart(riskCtx, {
    type: "doughnut",
    data: {
      labels: ["Low Risk", "Medium Risk", "High Risk"],
      datasets: [
        {
          data: [riskDist.Low, riskDist.Medium, riskDist.High],
          backgroundColor: ["#10b981", "#f59e0b", "#7c3aed"],
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { position: "bottom", labels: { boxWidth: 10, usePointStyle: true } },
      },
    },
  });
}

async function loadOrders() {
  const q = document.getElementById("orderSearchInput").value.trim();
  const stage = document.getElementById("orderStageFilter").value;
  const risk = document.getElementById("orderRiskFilter").value;
  const params = new URLSearchParams({ q, stage, risk });
  const res = await fetch(`/api/orders?${params.toString()}`);
  const data = await res.json();
  cachedOrders = data.orders;

  document.getElementById("ordersResultMeta").textContent = `Showing ${cachedOrders.length} ${cachedOrders.length === 1 ? "order" : "orders"}`;
  const tbody = document.getElementById("ordersTableBody");

  if (!cachedOrders.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:28px;">No matching orders found.</td></tr>`;
    return;
  }

  tbody.innerHTML = cachedOrders
    .map(
      (o) => `
      <tr>
        <td class="mono" style="font-weight:700;">${o.order_id}</td>
        <td>${o.customer}</td>
        <td>${o.origin.replace(" Hub", "")}</td>
        <td>${o.destination}</td>
        <td class="mono" style="white-space:nowrap;">${o.distance_km} km</td>
        <td>${stageBadge(o.stage, o.is_delayed)}</td>
        <td>${riskBadge(o.risk_level, o.delay_risk_score)}</td>
        <td>
          <select class="select-control" style="height:30px;font-size:12px;padding:0 6px;" onchange="updateOrderStage('${o.order_id}', this.value)">
            ${STAGES.map(
              (s) => `<option value="${s}" ${s === o.stage ? "selected" : ""}>${s}</option>`
            ).join("")}
          </select>
        </td>
        <td><a class="btn btn-secondary btn-sm" href="/tracking?order_id=${o.order_id}">Track</a></td>
      </tr>`
    )
    .join("");
}

window.updateOrderStage = async function (orderId, stage) {
  const res = await fetch(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
  if (res.ok) {
    showToast(`${orderId} updated to "${stage}"`);
    await Promise.all([loadOrders(), loadOverview()]);
  }
};

async function loadAnalytics() {
  const res = await fetch("/api/analytics");
  const data = await res.json();

  document.getElementById("metricMae").textContent = `${data.model_metrics.mae_hours}h`;
  document.getElementById("metricRmse").textContent = `${data.model_metrics.rmse_hours}h`;
  document.getElementById("metricR2").textContent = data.model_metrics.r2_score;
  document.getElementById("metricF1").textContent = data.model_metrics.f1_delay_classifier;

  const hCtx = document.getElementById("hourlyCompareChart");
  if (charts.hourly) charts.hourly.destroy();
  charts.hourly = new Chart(hCtx, {
    type: "line",
    data: {
      labels: data.hourly_dispatch.labels,
      datasets: [
        {
          label: "Actual Transit (hrs)",
          data: data.hourly_dispatch.actual_hours,
          borderColor: "#0f172a",
          backgroundColor: "rgba(15, 23, 42, 0.08)",
          tension: 0.35,
          fill: true,
        },
        {
          label: "AI Predicted ETA (hrs)",
          data: data.hourly_dispatch.predicted_hours,
          borderColor: "#7c3aed",
          borderDash: [5, 5],
          tension: 0.35,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false } },
        y: { grid: { color: "#f1f5f9" } },
      },
    },
  });

  const hubCtx = document.getElementById("hubVolumeChart");
  if (charts.hub) charts.hub.destroy();
  charts.hub = new Chart(hubCtx, {
    type: "bar",
    data: {
      labels: data.hub_volumes.labels,
      datasets: [
        {
          label: "Shipments",
          data: data.hub_volumes.counts,
          backgroundColor: "#6366f1",
          borderRadius: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: "#f1f5f9" } },
      },
    },
  });

  document.getElementById("carrierStatsBody").innerHTML = data.carrier_stats
    .map(
      (c) => `
      <tr>
        <td style="font-weight:700;">${c.carrier}</td>
        <td class="mono">${c.shipments}</td>
        <td><span class="badge ${c.on_time_pct >= 80 ? "badge-success" : "badge-warning"}">${c.on_time_pct}%</span></td>
        <td class="mono">${c.delayed}</td>
        <td class="mono">${c.avg_confidence}%</td>
      </tr>`
    )
    .join("");
}

function renderPredictionHistory(history) {
  const tbody = document.getElementById("predictionHistoryBody");
  tbody.innerHTML = history
    .map(
      (h) => `
      <tr>
        <td class="mono" style="font-weight:700;">${h.id}</td>
        <td>${h.route}</td>
        <td class="mono">${h.distance_km} km</td>
        <td class="mono" style="font-weight:700;">${h.predicted_eta}</td>
        <td>${riskBadge(h.risk_level, h.delay_risk)}</td>
        <td class="mono">${h.confidence}%</td>
        <td>${h.timestamp}</td>
      </tr>`
    )
    .join("");
}

async function runPrediction(e) {
  if (e) e.preventDefault();
  const payload = {
    origin: document.getElementById("predOrigin").value,
    destination: document.getElementById("predDest").value,
    carrier: document.getElementById("predCarrier").value,
    weather: document.getElementById("predWeather").value,
    traffic: document.getElementById("predTraffic").value,
    weight_kg: document.getElementById("predWeight").value,
    dispatch_hour: document.getElementById("predHour").value,
    distance_km: document.getElementById("predDistance").value,
  };

  const res = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  const p = data.prediction;

  document.getElementById("predEtaVal").textContent = `${p.predicted_eta_hours} hrs`;
  document.getElementById("predRiskVal").textContent = `${p.delay_risk_score}%`;
  document.getElementById("predConfVal").textContent = `${p.ai_confidence}%`;
  document.getElementById("predArrivalSub").textContent = `Est. Arrival: ${p.estimated_arrival} (${p.distance_km} km)`;
  document.getElementById("predSavedKm").textContent = `${p.optimized_km_saved} km saved`;
  document.getElementById("predRecAction").textContent = p.recommended_action;

  const badge = document.getElementById("predRiskBadge");
  badge.textContent = `${p.risk_level} Risk`;
  badge.className = `badge ${
    p.risk_level === "High"
      ? "badge-danger"
      : p.risk_level === "Medium"
      ? "badge-warning"
      : "badge-success"
  }`;

  const ctx = document.getElementById("featureImpactChart");
  if (charts.feat) charts.feat.destroy();
  charts.feat = new Chart(ctx, {
    type: "bar",
    data: {
      labels: p.feature_contributions.map((f) => f.feature),
      datasets: [
        {
          label: "Risk Contribution Score",
          data: p.feature_contributions.map((f) => f.impact),
          backgroundColor: ["#7c3aed", "#4f46e5", "#1e3a8a", "#6366f1", "#94a3b8"],
          borderRadius: 6,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { beginAtZero: true, grid: { color: "#f1f5f9" } },
        y: { grid: { display: false }, ticks: { autoSkip: false } },
      },
    },
  });

  renderPredictionHistory(data.history);
  if (e) showToast("AI ETA & Risk Prediction computed.");
}

async function loadSettings() {
  const res = await fetch("/api/settings");
  const { settings } = await res.json();
  document.getElementById("setWorkspaceName").value = settings.workspace_name;
  document.getElementById("setModelVersion").value = settings.model_version;
  document.getElementById("setSlaHours").value = settings.sla_threshold_hours;
  document.getElementById("setRiskThreshold").value = settings.delay_alert_threshold;
  document.getElementById("setAutoReroute").checked = settings.auto_reroute;
  document.getElementById("setWeatherFeed").checked = settings.weather_telemetry;
  document.getElementById("setTrafficFeed").checked = settings.traffic_feed;
  document.getElementById("setEmailAlerts").checked = settings.email_alerts;
}

async function saveSettings() {
  const payload = {
    workspace_name: document.getElementById("setWorkspaceName").value,
    model_version: document.getElementById("setModelVersion").value,
    sla_threshold_hours: Number(document.getElementById("setSlaHours").value),
    delay_alert_threshold: Number(document.getElementById("setRiskThreshold").value),
    auto_reroute: document.getElementById("setAutoReroute").checked,
    weather_telemetry: document.getElementById("setWeatherFeed").checked,
    traffic_feed: document.getElementById("setTrafficFeed").checked,
    email_alerts: document.getElementById("setEmailAlerts").checked,
  };
  const res = await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) showToast("Workspace & AI model settings saved.");
}

function setupGlobalSearch() {
  const input = document.getElementById("globalSearchInput");
  const dropdown = document.getElementById("globalSearchDropdown");

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      input.focus();
    }
  });

  input.addEventListener("input", async () => {
    const q = input.value.trim();
    if (!q) {
      dropdown.classList.remove("open");
      return;
    }
    const res = await fetch(`/api/orders?q=${encodeURIComponent(q)}`);
    const { orders } = await res.json();
    if (!orders.length) {
      dropdown.innerHTML = `<div class="search-result-item"><span>No shipments matching "${q}"</span></div>`;
    } else {
      dropdown.innerHTML = orders
        .slice(0, 6)
        .map(
          (o) => `
          <a class="search-result-item" href="/tracking?order_id=${o.order_id}">
            <div>
              <strong class="mono">${o.order_id}</strong> — ${o.customer}
              <div style="font-size:11.5px;color:var(--text-muted);">${o.destination} • ${o.stage}</div>
            </div>
            <span class="badge badge-purple">Track →</span>
          </a>`
        )
        .join("");
    }
    dropdown.classList.add("open");
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".topbar-search-wrap")) {
      dropdown.classList.remove("open");
    }
  });
}

function exportOrdersCsv() {
  if (!cachedOrders.length) return;
  const headers = ["Order ID", "Customer", "Origin", "Destination", "Carrier", "Stage", "Distance km", "ETA", "Risk Level", "Delay Score"];
  const rows = cachedOrders.map((o) => [
    o.order_id,
    `"${o.customer}"`,
    `"${o.origin}"`,
    `"${o.destination}"`,
    `"${o.carrier}"`,
    `"${o.stage}"`,
    o.distance_km,
    `"${o.eta_formatted}"`,
    o.risk_level,
    o.delay_risk_score,
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "lakshmi_k_orders.csv";
  a.click();
  showToast("Exported orders CSV.");
}

document.addEventListener("DOMContentLoaded", async () => {
  const initialPage = document.body.dataset.initialPage || "home";

  document.querySelectorAll(".nav-btn[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.page));
  });

  document.querySelectorAll("[data-jump]").forEach((el) => {
    el.addEventListener("click", () => navigateTo(el.dataset.jump));
  });

  window.addEventListener("popstate", (e) => {
    const page = e.state?.page || "home";
    navigateTo(page, false);
  });

  // Mobile Sidebar
  document.getElementById("mobileMenuBtn").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
    document.getElementById("sidebarOverlay").classList.toggle("open");
  });
  document.getElementById("sidebarOverlay").addEventListener("click", closeMobileSidebar);

  // Popovers
  const notifBtn = document.getElementById("notifBtn");
  const notifPop = document.getElementById("notifPopover");
  const profBtn = document.getElementById("profileBtn");
  const profPop = document.getElementById("profilePopover");

  notifBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    profPop.classList.remove("open");
    notifPop.classList.toggle("open");
  });
  profBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    notifPop.classList.remove("open");
    profPop.classList.toggle("open");
  });
  document.getElementById("markReadBtn").addEventListener("click", () => {
    document.getElementById("notifCount").textContent = "0";
    notifPop.classList.remove("open");
    showToast("All notifications marked as read.");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".popover-wrap")) {
      notifPop.classList.remove("open");
      profPop.classList.remove("open");
    }
  });

  // Orders filters
  document.getElementById("orderSearchInput").addEventListener("input", loadOrders);
  document.getElementById("orderStageFilter").addEventListener("change", loadOrders);
  document.getElementById("orderRiskFilter").addEventListener("change", loadOrders);
  document.getElementById("exportCsvBtn").addEventListener("click", exportOrdersCsv);

  // Create Order Modal
  const modal = document.getElementById("newOrderModal");
  const openModal = () => modal.classList.add("open");
  document.getElementById("openNewOrderBtn").addEventListener("click", openModal);
  document.getElementById("openNewOrderBtn2").addEventListener("click", openModal);
  document.getElementById("closeOrderModalBtn").addEventListener("click", () => modal.classList.remove("open"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.remove("open");
  });

  document.getElementById("newOrderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      customer: document.getElementById("newCustomer").value,
      origin: document.getElementById("newOrigin").value,
      destination: document.getElementById("newDest").value,
      carrier: document.getElementById("newCarrier").value,
      weather: document.getElementById("newWeather").value,
      weight_kg: document.getElementById("newWeight").value,
      stage: document.getElementById("newStage").value,
    };
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { order } = await res.json();
      modal.classList.remove("open");
      e.target.reset();
      showToast(`Created ${order.order_id} (Delay Risk: ${order.risk_level})`);
      await Promise.all([loadOverview(), loadOrders()]);
    }
  });

  // Prediction & Settings
  document.getElementById("predictionForm").addEventListener("submit", runPrediction);
  document.getElementById("saveSettingsBtn").addEventListener("click", saveSettings);

  setupGlobalSearch();
  await loadOverview();
  await loadOrders();
  await runPrediction(null);
  navigateTo(initialPage, false);
});
