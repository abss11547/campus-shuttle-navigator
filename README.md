# Campus Shuttle Navigator
A mobile-friendly web application built to help Purdue students navigate the free **Flexigo** fixed-route campus shuttle service by identifying nearby shuttle stops, matching direct or multi-loop transfer routes, and computing live arrival ETAs along road-snapped campus routes.

## The Problem
Purdue's free Flexigo campus shuttles operate on fixed loops, making it difficult for students walking out of residence halls or lecture buildings to quickly identify the closest boarding stop, determine which loop or transfer reaches their destination, or estimate when the next bus will arrive. Campus Shuttle Navigator solves this by providing instant stop matching, multi-loop transfer routing, and live shuttle arrival estimates on an interactive campus map.

## How It Works
1. **Location & Destination Input:** The user enters a destination building and sets a starting point using Browser GPS, the campus building dropdown, or by clicking directly on the map.
2. **Stop & Route Matching (`app.js`):** Using Haversine distance calculations against `data/stops.json`, the application locates the closest boarding stop and searches `data/routes.json` for either a direct single-loop segment or a two-leg transfer via shared hubs (`PMU` or `CL50 ↔ ARMS`).
3. **Road-Snapped Rendering & Live Bus Tracking:** The application queries the OSRM Routing API to draw road-following walking (dashed) and shuttle (solid) paths on a Leaflet.js map while animating all 7 active buses across the 3 fixed loops (`Ross-Ade`, `Purdue Mall`, and `Discovery Park`) to calculate real-time arrival ETAs.

![System Architecture Diagram](docs/Campus%20Shuttle%20Navigator%20-%20Flowchart.drawio.png)

## Supported Fixed Shuttle Loops (Mon–Fri, 7:00 AM – 7:00 PM)
- **Ross-Ade Loop (2 Active Buses):** Ross-Ade Stadium, Neil Armstrong Hall of Engineering (ARMS), Purdue Memorial Union (PMU), Purdue Armory.
- **Purdue Mall Loop (3 Active Buses):** Purdue Memorial Union (PMU), McCutcheon Residence Hall, Hillenbrand Residence Hall, Cordova Recreational Sports Center (CoRec), Ford Dining Court.
- **Discovery Park Loop (2 Active Buses):** Purdue University Airport / Niswonger Aviation (NISW), Discovery Park / Convergence Center, Lynn Hall of Veterinary Medicine (LYNN), Class of 1950 Lecture Hall (CL50).

## Tech Stack
- **Languages:** JavaScript (ES6+), HTML5, CSS3, Bash
- **Libraries & APIs:** Leaflet.js, OpenStreetMap, OSRM Routing API, Browser Geolocation API
- **Data Storage:** Local JSON (`data/stops.json`, `data/routes.json`)

## Setup & How to Run
1. **Clone the repository:**
   ```bash
   git clone [https://github.com/abss11547/campus-shuttle-navigator.git](https://github.com/abss11547/campus-shuttle-navigator.git)
   cd campus-shuttle-navigator
## Roadmap

- [x] Create JSON datasets for all 12 campus shuttle stops and 3 fixed loops (`data/stops.json`, `data/routes.json`)
- [x] Write Bash data-integrity validation script (`scripts/check-data.sh`)
- [x] Build interactive Leaflet.js campus map with GPS, building dropdown, and map-click start selection
- [x] Integrate OSRM road-snapped routing and live multi-bus tracking across all 7 active buses
- [x] Add schedule-aware headways (Peak vs. Off-Peak) and multi-loop transfer routing at PMU and CL50/ARMS
- [ ] Integrate authenticated live GTFS / Flexigo vehicle telemetry feeds when publicly accessible
- [ ] Add live bus occupancy indicators and approaching-shuttle notifications

## Video Walkthrough
- [CS 19300 Final Project Walkthrough Video](https://youtu.be/XKh3tGBbVZQ)
