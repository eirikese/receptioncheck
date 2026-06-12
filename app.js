const DB_KEY = "cellReceptionGpsLogger.samples.v1";
const SETTINGS_KEY = "cellReceptionGpsLogger.settings.v1";

let watchId = null;
let currentPosition = null;
let samples = loadSamples();
let startedAt = null;
let durationTimer = null;
let lastAutoLogMs = 0;
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);

const qualityLabels = {
  0: "0 / 5 — no service",
  1: "1 / 5 — unusable",
  2: "2 / 5 — weak",
  3: "3 / 5 — usable",
  4: "4 / 5 — good",
  5: "5 / 5 — excellent"
};

function loadSamples() {
  try { return JSON.parse(localStorage.getItem(DB_KEY) || "[]"); }
  catch { return []; }
}

function saveSamples() {
  localStorage.setItem(DB_KEY, JSON.stringify(samples));
  render();
}

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    if (s.carrier) $("carrier").value = s.carrier;
    if (s.radio) $("radio").value = s.radio;
    if (s.interval) $("interval").value = String(s.interval);
  } catch {}
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    carrier: $("carrier").value.trim(),
    radio: $("radio").value,
    interval: Number($("interval").value)
  }));
}

function getNetworkInfo() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!c) return {};
  return {
    networkType: c.type || "",
    effectiveType: c.effectiveType || "",
    downlinkMbps: typeof c.downlink === "number" ? c.downlink : null,
    rttMs: typeof c.rtt === "number" ? c.rtt : null,
    saveData: Boolean(c.saveData)
  };
}

function positionToRecord(pos, source = "auto") {
  const coords = pos.coords;
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(),
    timestamp: new Date().toISOString(),
    source,
    quality: Number($("quality").value),
    carrier: $("carrier").value.trim(),
    radio: $("radio").value,
    notes: $("notes").value.trim(),
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracyMeters: coords.accuracy ?? null,
    altitudeMeters: coords.altitude ?? null,
    altitudeAccuracyMeters: coords.altitudeAccuracy ?? null,
    headingDegrees: coords.heading ?? null,
    speedMps: coords.speed ?? null,
    ...getNetworkInfo()
  };
}

function startTracking() {
  if (!navigator.geolocation) {
    alert("Geolocation is not available in this browser.");
    return;
  }

  saveSettings();
  startedAt = Date.now();
  lastAutoLogMs = 0;
  $("gpsStatus").textContent = "Starting…";
  $("startBtn").disabled = true;
  $("stopBtn").disabled = false;
  $("markBtn").disabled = false;

  durationTimer = setInterval(updateDuration, 1000);
  updateDuration();

  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      currentPosition = pos;
      $("gpsStatus").textContent = "Tracking";
      updateCurrentPosition();

      const intervalMs = Number($("interval").value) * 1000;
      const now = Date.now();
      if ($("autoLog").checked && now - lastAutoLogMs >= intervalMs) {
        samples.push(positionToRecord(pos, "auto"));
        lastAutoLogMs = now;
        saveSamples();
      }
    },
    (err) => {
      $("gpsStatus").textContent = "GPS error";
      $("currentPosition").textContent = `${err.code}: ${err.message}`;
    },
    {
      enableHighAccuracy: true,
      maximumAge: 1000,
      timeout: 15000
    }
  );
}

function stopTracking() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  $("gpsStatus").textContent = currentPosition ? "Stopped" : "Not started";
  $("startBtn").disabled = false;
  $("stopBtn").disabled = true;
  $("markBtn").disabled = !currentPosition;
  clearInterval(durationTimer);
}

function logPointNow() {
  if (!currentPosition) {
    alert("No GPS fix yet. Start tracking and wait for a location.");
    return;
  }
  samples.push(positionToRecord(currentPosition, "manual"));
  lastAutoLogMs = Date.now();
  saveSamples();
}

function updateCurrentPosition() {
  if (!currentPosition) return;
  const c = currentPosition.coords;
  $("accuracy").textContent = c.accuracy ? `±${Math.round(c.accuracy)} m` : "—";
  const net = getNetworkInfo();
  $("currentPosition").textContent =
`Latitude:  ${c.latitude}
Longitude: ${c.longitude}
Accuracy:  ${c.accuracy ? Math.round(c.accuracy) + " m" : "unknown"}
Altitude:  ${c.altitude ?? "unknown"}
Speed:     ${c.speed ?? "unknown"} m/s
Heading:   ${c.heading ?? "unknown"}°
Network:   ${net.effectiveType || net.networkType || "not exposed"}
Downlink:  ${net.downlinkMbps ?? "not exposed"} Mbps
RTT:       ${net.rttMs ?? "not exposed"} ms`;
}

function updateDuration() {
  if (!startedAt) {
    $("duration").textContent = "00:00";
    return;
  }
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const m = String(Math.floor(seconds / 60)).padStart(2, "0");
  const s = String(seconds % 60).padStart(2, "0");
  $("duration").textContent = `${m}:${s}`;
}

function render() {
  $("sampleCount").textContent = samples.length;
  $("sampleTable").innerHTML = samples.slice(-50).reverse().map(s => `
    <tr>
      <td>${new Date(s.timestamp).toLocaleString()}</td>
      <td>${s.quality}/5</td>
      <td>${Number(s.latitude).toFixed(6)}</td>
      <td>${Number(s.longitude).toFixed(6)}</td>
      <td>${s.accuracyMeters ? Math.round(s.accuracyMeters) + " m" : "—"}</td>
      <td>${[s.radio, s.effectiveType, s.downlinkMbps ? s.downlinkMbps + " Mbps" : ""].filter(Boolean).join(" / ") || "—"}</td>
    </tr>
  `).join("");
}

function download(filename, mime, text) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[,"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function exportCsv() {
  const cols = [
    "timestamp","source","quality","carrier","radio","notes",
    "latitude","longitude","accuracyMeters","altitudeMeters",
    "headingDegrees","speedMps","networkType","effectiveType",
    "downlinkMbps","rttMs","saveData"
  ];
  const lines = [cols.join(",")];
  for (const s of samples) lines.push(cols.map(c => csvEscape(s[c])).join(","));
  download(`cell-reception-log-${new Date().toISOString().slice(0,10)}.csv`, "text/csv", lines.join("\n"));
}

function exportJson() {
  download(`cell-reception-log-${new Date().toISOString().slice(0,10)}.json`, "application/json", JSON.stringify(samples, null, 2));
}

function exportGeoJson() {
  const geo = {
    type: "FeatureCollection",
    features: samples.map(s => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.longitude, s.latitude] },
      properties: { ...s, latitude: undefined, longitude: undefined }
    }))
  };
  download(`cell-reception-log-${new Date().toISOString().slice(0,10)}.geojson`, "application/geo+json", JSON.stringify(geo, null, 2));
}

function clearData() {
  if (!confirm("Clear all locally stored samples? Export first if you need them.")) return;
  samples = [];
  saveSamples();
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const incoming = JSON.parse(reader.result);
      if (!Array.isArray(incoming)) throw new Error("JSON must be an array of samples.");
      samples = [...samples, ...incoming];
      saveSamples();
      alert(`Imported ${incoming.length} samples.`);
    } catch (e) {
      alert(`Import failed: ${e.message}`);
    }
  };
  reader.readAsText(file);
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  $("installState").textContent = "Install available";
  $("installState").onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("installState").textContent = "PWA ready";
  };
});

$("quality").addEventListener("input", () => {
  $("qualityText").textContent = qualityLabels[$("quality").value];
});
$("startBtn").addEventListener("click", startTracking);
$("stopBtn").addEventListener("click", stopTracking);
$("markBtn").addEventListener("click", logPointNow);
$("csvBtn").addEventListener("click", exportCsv);
$("jsonBtn").addEventListener("click", exportJson);
$("geoBtn").addEventListener("click", exportGeoJson);
$("clearBtn").addEventListener("click", clearData);
$("carrier").addEventListener("change", saveSettings);
$("radio").addEventListener("change", saveSettings);
$("interval").addEventListener("change", saveSettings);
$("importFile").addEventListener("change", (e) => {
  if (e.target.files[0]) importJson(e.target.files[0]);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js"));
}

loadSettings();
render();
