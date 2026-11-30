# Campus Shuttle Navigator

A mobile-friendly web application built to help Purdue students navigate the free **Flexigo** fixed-route campus shuttle service. Students enter their destination, set their current location (via Browser GPS, campus building selector, or clicking directly on the map), and immediately see their nearest shuttle stop, recommended shuttle loop (including multi-loop transfers), live bus ETA, and road-snapped route to their destination.

## Project Goal
Make it easier for Purdue students to use the free campus shuttle service by identifying nearby bus stops, matching single-loop or multi-loop transfer routes, showing real-time bus positions along campus roads, and estimating arrival and total journey duration.

## Supported Fixed Shuttle Loops (Mon–Fri, 7:00 AM – 7:00 PM)
- **Ross-Ade Loop (2 Active Buses):** Ross-Ade Stadium, Neil Armstrong Hall of Engineering (ARMS), Purdue Memorial Union (PMU), Purdue Armory.
- **Purdue Mall Loop (3 Active Buses):** Purdue Memorial Union (PMU), McCutcheon Residence Hall, Hillenbrand Residence Hall, Cordova Recreational Sports Center (CoRec), Ford Dining Court.
- **Discovery Park Loop (2 Active Buses):** Purdue University Airport / Niswonger Aviation (NISW), Discovery Park Lot, Lynn Hall of Veterinary Medicine (LYNN), Class of 1950 Lecture Hall (CL50).

## Implemented Features
- **Interactive Campus Map:** Powered by **Leaflet.js** and **OpenStreetMap**, displaying all 12 shuttle stops across the three fixed loops and highlighting walking and shuttle routes.
- **Road-Snapped Routing (OSRM):** Queries the OpenStreetMap Routing Machine API so walking paths (dashed lines) and shuttle routes (solid lines) follow actual West Lafayette streets.
- **Multi-Loop Transfer Routing:** Automatically detects cross-loop trips and builds two-leg transfer itineraries via **Purdue Memorial Union (PMU)** (Ross-Ade ↔ Purdue Mall) or **CL50 ↔ Armstrong Hall** (Discovery Park ↔ Ross-Ade/Purdue Mall), rendering both road-snapped shuttle legs on the map.
- **Live Multi-Bus Tracking:** Animates all 7 active buses (`Ross-Ade #101–#102`, `Purdue Mall #201–#203`, `Discovery Park #301–#302`) along the road network and computes live arrival ETAs from the nearest bus.
- **Flexible Location Detection:** Uses the **Browser Geolocation API** with manual fallbacks (clicking anywhere on the map or selecting a campus building).
- **Schedule-Aware Arrival & Journey Estimates:** Calculates expected shuttle arrival clock times and total travel duration across Daytime/Peak and Evening/Off-Peak headways.
- **Data Validation Script:** Includes `scripts/check-data.sh` to verify JSON data integrity before running.

## Tech Stack
- **Languages:** JavaScript (ES6+), HTML5, CSS3, Bash
- **Libraries & APIs:** Leaflet.js, OpenStreetMap, OSRM Routing API, Browser Geolocation API
- **Data Storage:** Local JSON (`data/stops.json`, `data/routes.json`)

## How to Run
1. Clone this repository:
   ```bash
   git clone [https://github.com/abss11547/campus-shuttle-navigator.git](https://github.com/abss11547/campus-shuttle-navigator.git)
   cd campus-shuttle-navigator