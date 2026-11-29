let stopsData = [];
let routesData = [];
let map = null;
let activeRouteLayer = null;
let startMarker = null;
let startCoords = null;

// Initialize Leaflet map centered on Purdue West Lafayette campus
function initMap() {
  map = L.map("map").setView([40.4273, -86.9175], 15);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  activeRouteLayer = L.layerGroup().addTo(map);
}

// Load stops.json and routes.json and draw stop pins on the map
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
      fillColor: "#2563eb",
      color: "#ffffff",
      weight: 2,
      fillOpacity: 0.95
    })
      .bindPopup(`<strong>${stop.name}</strong><br>Serves: ${stop.building}`)
      .addTo(map);
  });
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

// Match destination, find best shuttle route, and calculate ETA
function calculateTripGuidance() {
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
    const boardIdx = route.stop_ids.indexOf(nearestBoard.stop.id);
    const exitIdx = route.stop_ids.indexOf(destStop.id);

    if (boardIdx !== -1 && exitIdx !== -1 && exitIdx > boardIdx) {
      const rideMins = (exitIdx - boardIdx) * route.minutes_per_segment;
      const headway =
        scheduleMode === "peak" ? route.peak_headway_mins : route.offpeak_headway_mins;
      const waitMins = Math.round(headway / 2);
      const totalDuration = nearestBoard.walkMins + waitMins + rideMins;

      if (!bestRouteMatch || totalDuration < bestRouteMatch.totalDuration) {
        bestRouteMatch = {
          route,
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
      <h2>No Suitable Direct Shuttle Route Found</h2>
      <p>Nearest stop is <strong>${nearestBoard.stop.name}</strong>, but no single Flexigo shuttle runs directly to <strong>${destStop.building}</strong> from there. Try selecting another starting stop or walking directly (${walkMinutes(startCoords.lat, startCoords.lon, destStop.lat, destStop.lon)} mins).</p>
    `;
    return;
  }

  const routeCoords = [
    [startCoords.lat, startCoords.lon],
    [bestRouteMatch.boardStop.lat, bestRouteMatch.boardStop.lon],
    [bestRouteMatch.exitStop.lat, bestRouteMatch.exitStop.lon]
  ];

  L.polyline(routeCoords, {
    color: bestRouteMatch.route.color,
    weight: 5
  }).addTo(activeRouteLayer);

  map.fitBounds(routeCoords, { padding: [45, 45] });

  const busArrivalClock = formatClockTime(bestRouteMatch.walkToStop + bestRouteMatch.waitMins);
  const destinationArrivalClock = formatClockTime(bestRouteMatch.totalDuration);

  box.innerHTML = `
    <h2>Trip Guidance Ready</h2>
    <ul>
      <li><strong>Nearest Stop:</strong> ${bestRouteMatch.boardStop.name} (${bestRouteMatch.walkToStop} min walk)</li>
      <li><strong>Recommended Shuttle:</strong> ${bestRouteMatch.route.name} (${bestRouteMatch.route.route_id})</li>
      <li><strong>Estimated Bus Arrival:</strong> ~${bestRouteMatch.waitMins} min wait (around <strong>${busArrivalClock}</strong>)</li>
      <li><strong>Approximate Journey Duration:</strong> <strong>${bestRouteMatch.totalDuration} mins</strong> total (Arrive ~${destinationArrivalClock})</li>
    </ul>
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