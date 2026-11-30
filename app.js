let stopsData = [];
let routesData = [];
let map = null;
let activeRouteLayer = null;
let liveBusLayer = null;
let startMarker = null;
let startCoords = null;
let liveBuses = [];
let trackingTimer = null;

// Initialize Leaflet map centered on Purdue West Lafayette campus
function initMap() {
  map = L.map("map").setView([40.4268, -86.9195], 14);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  activeRouteLayer = L.layerGroup().addTo(map);
  liveBusLayer = L.layerGroup().addTo(map);
}

// Fetch real road geometry between waypoints using OSRM
async function fetchRoadPath(waypoints, profile = "driving") {
  const coordString = waypoints.map((pt) => `${pt[1]},${pt[0]}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordString}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    if (data.code === "Ok" && data.routes && data.routes.length > 0) {
      // Convert [lon, lat] GeoJSON coords to [lat, lon] for Leaflet
      return data.routes[0].geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    }
  } catch (err) {
    console.warn("OSRM routing unavailable, falling back to direct coordinates:", err);
  }
  return waypoints;
}

// Load stops.json and routes.json, draw stop pins, and start live bus tracking
async function loadShuttleData() {
  const [stopsRes, routesRes] = await Promise.all([
    fetch("data/stops.json"),
    fetch("data/routes.json")
  ]);
  const stopsJson = await stopsRes.json();
  const routesJson = await routesRes.json();

  stopsData = stopsJson.stops;
  routesData = routesJson.routes;

  const datalist = document.getElementById("destination-list");
  const buildingSelect = document.getElementById("building-select");

  stopsData.forEach((stop) => {
    datalist.appendChild(new Option(stop.building, stop.building));
    buildingSelect.add(new Option(stop.building, stop.id));

    L.circleMarker([stop.lat, stop.lon], {
      radius: 7,
      fillColor: "#111827",
      color: "#cfb991",
      weight: 2.5,
      fillOpacity: 0.95
    })
      .bindPopup(`<strong>${stop.name}</strong><br>Serves: ${stop.building}`)
      .addTo(map);
  });

  await startLiveBusTracking();
}

// Build road-snapped loop paths and animate ALL active buses on each loop
async function startLiveBusTracking() {
  liveBusLayer.clearLayers();
  liveBuses = [];

  for (let i = 0; i < routesData.length; i++) {
    const route = routesData[i];
    const waypoints = route.stop_ids
      .map((id) => stopsData.find((s) => s.id === id))
      .filter(Boolean)
      .map((s) => [s.lat, s.lon]);

    const roadCoords = await fetchRoadPath(waypoints, "driving");
    if (roadCoords.length < 2) continue;

    // Draw background loop outline along real campus roads
    L.polyline(roadCoords, {
      color: route.color,
      weight: 3,
      opacity: 0.25
    }).addTo(liveBusLayer);

    // Spawn all active buses configured for this loop (e.g., 2, 3, and 2)
    const busCount = Number(route.active_buses) || 1;
    const baseBusNumber = (i + 1) * 100;

    for (let b = 0; b < busCount; b++) {
      const busNumber = baseBusNumber + b + 1;
      const shortName = route.name.replace(" Loop", "");

      const busIcon = L.divIcon({
        className: "live-bus-pin",
        html: `<div style="background:${route.color};color:#fff;padding:2px 6px;border-radius:12px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,0.35);white-space:nowrap;">🚌 ${shortName} #${busNumber}</div>`,
        iconSize: [118, 24],
        iconAnchor: [59, 12]
      });

      const startIdx = Math.floor((roadCoords.length / busCount) * b);
      const marker = L.marker(roadCoords[startIdx], { icon: busIcon })
        .bindPopup(
          `<strong>Live Shuttle: ${route.name} (Bus #${busNumber})</strong><br>Hours: ${route.operating_hours}<br>Active Fleet: ${busCount} buses on loop`
        )
        .addTo(liveBusLayer);

      liveBuses.push({
        busNumber,
        route,
        roadCoords,
        index: startIdx,
        marker
      });
    }
  }

  if (trackingTimer) clearInterval(trackingTimer);
  trackingTimer = setInterval(() => {
    liveBuses.forEach((bus) => {
      bus.index = (bus.index + 1) % bus.roadCoords.length;
      bus.marker.setLatLng(bus.roadCoords[bus.index]);
    });
  }, 900);
}

// Haversine distance in miles
function haversineMiles(lat1, lon1, lat2, lon2) {
  const R = 3958.8;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Convert distance to walking minutes (3.0 mph average pace)
function walkMinutes(lat1, lon1, lat2, lon2) {
  const miles = haversineMiles(lat1, lon1, lat2, lon2);
  return Math.max(1, Math.round((miles / 3.0) * 60));
}

// Set or move the user's starting pin on the map
function setStartingLocation(lat, lon, label) {
  startCoords = { lat, lon, label };
  document.getElementById("location-status").textContent = `Start set: ${label}`;

  if (startMarker) map.removeLayer(startMarker);
  startMarker = L.marker([lat, lon])
    .addTo(map)
    .bindPopup(`<strong>Start:</strong> ${label}`)
    .openPopup();
}

// Browser Geolocation API + Map-Click Manual Fallback
function requestGPSLocation() {
  const statusEl = document.getElementById("location-status");
  if (!navigator.geolocation) {
    statusEl.textContent = "GPS not supported. Pick a building or click the map.";
    return;
  }

  statusEl.textContent = "Requesting current location...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      setStartingLocation(pos.coords.latitude, pos.coords.longitude, "Current GPS Location");
      map.setView([pos.coords.latitude, pos.coords.longitude], 16);
    },
    () => {
      statusEl.textContent = "Location unavailable/denied. Click on the map or select a building.";
    }
  );
}

// Find nearest shuttle stop to starting coordinates
function findNearestStop(coords) {
  let nearest = null;
  let shortestWalk = Infinity;

  stopsData.forEach((stop) => {
    const mins = walkMinutes(coords.lat, coords.lon, stop.lat, stop.lon);
    if (mins < shortestWalk) {
      shortestWalk = mins;
      nearest = stop;
    }
  });

  return { stop: nearest, walkMins: shortestWalk };
}

// Format clock time N minutes from now
function formatClockTime(minutesFromNow) {
  const target = new Date(Date.now() + minutesFromNow * 60000);
  return target.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// Get ordered stop slice around a circular loop
function getLoopSegmentStops(stopIds, boardId, exitId) {
  const uniqueStops = stopIds.slice(0, -1); // remove closing duplicate
  const startIdx = uniqueStops.indexOf(boardId);
  const endIdx = uniqueStops.indexOf(exitId);
  if (startIdx === -1 || endIdx === -1) return null;

  const segment = [];
  let idx = startIdx;
  while (true) {
    segment.push(uniqueStops[idx]);
    if (idx === endIdx) break;
    idx = (idx + 1) % uniqueStops.length;
  }
  return segment;
}

// Match destination, find best circular shuttle loop, draw road path, and show live ETA
async function calculateTripGuidance() {
  const destQuery = document.getElementById("dest-input").value.trim().toLowerCase();
  const scheduleMode = document.getElementById("schedule-mode").value;
  const box = document.getElementById("guidance-box");
  box.classList.remove("hidden", "error");
  activeRouteLayer.clearLayers();

  if (!startCoords) {
    box.classList.add("error");
    box.innerHTML = "<p>Please set your starting location using GPS, the dropdown, or by clicking on the map.</p>";
    return;
  }

  const destStop = stopsData.find(
    (s) => s.building.toLowerCase().includes(destQuery) || s.name.toLowerCase().includes(destQuery)
  );

  if (!destQuery || !destStop) {
    box.classList.add("error");
    box.innerHTML = "<p>Destination not recognized. Please select a campus building from the suggestions.</p>";
    return;
  }

  const nearestBoard = findNearestStop(startCoords);

  if (nearestBoard.stop.id === destStop.id) {
    box.innerHTML = `
      <h2>You Are Already Nearby!</h2>
      <p>Your destination (<strong>${destStop.building}</strong>) is right at your nearest stop (${destStop.name}) — about a <strong>${nearestBoard.walkMins} min walk</strong>.</p>
    `;
    return;
  }

  let bestRouteMatch = null;

  routesData.forEach((route) => {
    const segmentIds = getLoopSegmentStops(route.stop_ids, nearestBoard.stop.id, destStop.id);

    if (segmentIds && segmentIds.length > 1) {
      const stopsCount = segmentIds.length - 1;
      const rideMins = stopsCount * route.minutes_per_segment;
      const headway =
        scheduleMode === "peak" ? route.peak_headway_mins : route.offpeak_headway_mins;

      // Find the closest live bus among ALL buses running on this loop
      const routeBuses = liveBuses.filter((b) => b.route.route_id === route.route_id);
      let waitMins = Math.round(headway / 2);
      let closestBusNumber = null;

      if (routeBuses.length > 0) {
        let minDistMiles = Infinity;
        routeBuses.forEach((bus) => {
          const busPos = bus.marker.getLatLng();
          const distMiles = haversineMiles(
            busPos.lat,
            busPos.lng,
            nearestBoard.stop.lat,
            nearestBoard.stop.lon
          );
          if (distMiles < minDistMiles) {
            minDistMiles = distMiles;
            closestBusNumber = bus.busNumber;
          }
        });
        waitMins = Math.max(1, Math.min(headway, Math.round((minDistMiles / 12) * 60)));
      }

      const totalDuration = nearestBoard.walkMins + waitMins + rideMins;

      if (!bestRouteMatch || totalDuration < bestRouteMatch.totalDuration) {
        bestRouteMatch = {
          route,
          segmentIds,
          closestBusNumber,
          boardStop: nearestBoard.stop,
          exitStop: destStop,
          walkToStop: nearestBoard.walkMins,
          waitMins,
          rideMins,
          totalDuration
        };
      }
    }
  });

  if (!bestRouteMatch) {
    box.classList.add("error");
    box.innerHTML = `
      <h2>No Direct Loop Between These Two Stops</h2>
      <p>Nearest stop is <strong>${nearestBoard.stop.name}</strong>, which is on a different loop than <strong>${destStop.building}</strong>. Transfer at <strong>PMU</strong> (Ross-Ade &harr; Purdue Mall) or walk directly (${walkMinutes(startCoords.lat, startCoords.lon, destStop.lat, destStop.lon)} mins).</p>
    `;
    return;
  }

  box.innerHTML = `<p>Calculating road route for <strong>${bestRouteMatch.route.name}</strong>...</p>`;

  // 1. Walk path from start point to boarding stop
  const walkCoords = await fetchRoadPath(
    [
      [startCoords.lat, startCoords.lon],
      [bestRouteMatch.boardStop.lat, bestRouteMatch.boardStop.lon]
    ],
    "foot"
  );

  // 2. Bus road path along all intermediate stops on the loop
  const busWaypoints = bestRouteMatch.segmentIds
    .map((id) => stopsData.find((s) => s.id === id))
    .map((s) => [s.lat, s.lon]);

  const busRoadCoords = await fetchRoadPath(busWaypoints, "driving");

  // Draw walking segment (dashed) and bus road path (solid)
  const walkLine = L.polyline(walkCoords, {
    color: "#475569",
    weight: 4,
    dashArray: "6, 8"
  }).addTo(activeRouteLayer);

  const busLine = L.polyline(busRoadCoords, {
    color: bestRouteMatch.route.color,
    weight: 6
  }).addTo(activeRouteLayer);

  const combinedBounds = L.featureGroup([walkLine, busLine]).getBounds();
  map.fitBounds(combinedBounds, { padding: [45, 45] });

  const busArrivalClock = formatClockTime(bestRouteMatch.walkToStop + bestRouteMatch.waitMins);
  const destinationArrivalClock = formatClockTime(bestRouteMatch.totalDuration);
  const busLabel = bestRouteMatch.closestBusNumber ? `Bus #${bestRouteMatch.closestBusNumber} — ` : "";

  box.innerHTML = `
    <h2>Trip Guidance Ready</h2>
    <ul>
      <li><strong>Nearest Stop:</strong> ${bestRouteMatch.boardStop.name} (${bestRouteMatch.walkToStop} min walk)</li>
      <li><strong>Recommended Shuttle:</strong> ${bestRouteMatch.route.name} (${bestRouteMatch.route.operating_hours})</li>
      <li><strong>Live Bus ETA at Stop:</strong> ${busLabel}~${bestRouteMatch.waitMins} min wait (around <strong>${busArrivalClock}</strong>)</li>
      <li><strong>Approximate Journey Duration:</strong> <strong>${bestRouteMatch.totalDuration} mins</strong> total (Arrive ~${destinationArrivalClock})</li>
    </ul>
    <p class="hint-text" style="margin-top:0.5rem;">
      Solid line = shuttle road path &middot; Dashed line = walk to stop &middot;
      <a href="https://purdue.flexigo.com/routes" target="_blank" rel="noopener">Official Purdue Flexigo Portal &nearr;</a>
    </p>
  `;
}

window.addEventListener("DOMContentLoaded", async () => {
  initMap();
  await loadShuttleData();

  document.getElementById("gps-btn").addEventListener("click", requestGPSLocation);

  document.getElementById("building-select").addEventListener("change", (e) => {
    const selected = stopsData.find((s) => s.id === e.target.value);
    if (selected) {
      setStartingLocation(selected.lat, selected.lon, selected.building);
      map.setView([selected.lat, selected.lon], 16);
    }
  });

  map.on("click", (e) => {
    document.getElementById("building-select").value = "";
    setStartingLocation(
      e.latlng.lat,
      e.latlng.lng,
      `Pinned Map Location (${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)})`
    );
  });

  document.getElementById("search-btn").addEventListener("click", calculateTripGuidance);
});