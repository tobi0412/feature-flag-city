# Feature Flag City

Feature Flag City is an interactive 3D diorama shared by everyone who has it open. Turn on **Cars** in one tab and traffic starts moving in another, even when the tabs are connected to different servers. Each browser renders its own city from the same four flag values. PostgreSQL remembers the settings between visits, and Redis carries changes between the Go servers so connected browsers update live.

![Daytime view of the floating city with the central tower and cars enabled, beside the flag controls and server telemetry](docs/images/city-day.jpg)

## Run locally

Start Docker with the Compose plugin, then run this command from the repository root. The containers build the frontend and backend, so Docker is the only local build dependency. Use a WebGL 2-capable browser for the 3D view.

```sh
docker compose up --build --wait
```

1. Open [Feature Flag City](http://localhost) in two tabs. Drag to orbit and scroll to zoom. On a touchscreen, drag with one finger and pinch to zoom.
2. Switch on **Cars** in one tab. Both tabs should show traffic. The telemetry panel identifies the backend serving each WebSocket and displays its measured round-trip latency.
3. Run `docker compose ps` to check the three backend replicas, or inspect their routes in the [local Traefik dashboard](http://localhost:8025/dashboard/).

To use different host ports, copy [.env.example](.env.example) to `.env`, set `ENTRYPOINT_PORT` and `TRAEFIK_DASHBOARD_PORT`, and run Compose again. Both published ports bind to the loopback interface. Stop the stack with `docker compose down`. PostgreSQL keeps the flag settings in its named volume between starts.

## Explore the city

| Switch | Flag key | Effect |
| --- | --- | --- |
| Night mode | `night_mode` | Changes the sky, lighting, and control panel to their night palettes. |
| Rain | `enable_rain` | Animates rain across the island. |
| Central tower | `show_central_tower` | Raises an illuminated landmark in the central plaza. |
| Cars | `cars` | Sends 34 cars around 22 road loops, using separate lanes and rounded turns. |

All four flags start off on a fresh database and can be combined. Camera position stays local to each tab.

| Street traffic by day | Tower and rain at night |
| --- | --- |
| [![Closer view of cars following the streets between city blocks](docs/images/city-traffic.jpg)](docs/images/city-traffic.jpg) | [![Night lighting and rain over the island with all four flags enabled](docs/images/city-night.jpg)](docs/images/city-night.jpg) |

## Architecture

Traefik provides one origin for the application. It routes asset requests to NGINX and balances API requests and new WebSocket connections across three Go processes. Each open socket stays with the replica that accepted it.

```mermaid
flowchart LR
    Browser["Browser tabs"] --> Proxy["Traefik"]
    subgraph Stack["Local Docker Compose stack"]
        Proxy -->|"HTML, JS, CSS, models"| Web["NGINX"]
        Proxy -->|"/api, /ws, /health"| API["Go backend × 3"]
        API -->|"Read snapshots and write flags"| DB[("PostgreSQL")]
        API -->|"Publish flag changes"| Bus["Redis Pub/Sub"]
        Bus -->|"Deliver to each replica"| API
    end
```

### How a change reaches another tab

Each replica subscribes to the Redis channel `feature_flags`. A switch sends an explicit desired value to `POST /api/toggle`. The receiving replica holds a per-flag PostgreSQL advisory lock across the database write and Redis publish, keeping concurrent changes to the same flag in order. The diagram follows the update to a tab connected to a different replica.

```mermaid
sequenceDiagram
    actor A as Tab A
    participant W as Go replica 1
    participant DB as PostgreSQL
    participant R as Redis
    participant P as Go replica 2
    actor B as Tab B
    B->>P: Open WebSocket through Traefik
    P->>DB: Read current flags
    DB-->>P: Snapshot
    P-->>B: init
    A->>W: POST /api/toggle with cars = true
    W->>DB: Lock flag and save value
    W->>R: Publish change
    W->>DB: Release lock
    W-->>A: HTTP 200
    R-->>P: Deliver change to subscriber
    P-->>B: WebSocket update
    B->>B: Update Zustand and render traffic
```

PostgreSQL holds the durable state. Redis delivers live events to active subscribers. If a publish fails after a successful write, the API returns HTTP 503. When a browser reconnects, its new WebSocket receives a fresh PostgreSQL snapshot. The browser pings the connected replica every five seconds for the telemetry display.

## Technology

| Layer | Technologies | Role |
| --- | --- | --- |
| Interface | React, JavaScript/JSX, CSS, Lucide React | Responsive controls, connection status, icons, and telemetry. |
| Client state | Zustand, Fetch API, native WebSocket API | Sends switch requests over HTTP and applies snapshots and updates from the server. |
| 3D renderer | Three.js, React Three Fiber, Drei, WebGL 2 | Loads models, lights the scene, and provides orbit controls. Instanced meshes share geometry for repeated buildings and cars. The scene renders on demand while idle and continuously while rain or traffic is active. |
| Assets | Kenney city, road, industrial, suburb, and nature kits | Local GLB models and PNG texture atlases supply the districts and their surroundings. The [asset catalog](frontend/src/data/city-assets.json) records model dimensions and source kits. |
| Server | Go, `net/http`, Gorilla WebSocket | Handles flag writes, accepts WebSockets, and broadcasts through a replica-local connection hub. |
| Persistence and events | PostgreSQL 15, Go `database/sql` and `lib/pq`, Redis 7, `go-redis` | Stores flag values as JSONB and distributes changes across replicas. |
| Build and runtime | Node.js 24, npm, Vite, NGINX, Traefik 3, Docker Compose | Builds the browser bundle, serves static files, routes traffic, and starts the local services with health checks. |
| Verification | Go testing and race detector, go-sqlmock, Vitest, jsdom, Testing Library, Playwright, Oxlint | Exercises backend adapters, client state and controls, two-tab synchronization, and frontend lint rules. |

## Development and verification

With Compose running, start the Vite dev server for frontend hot reload. It proxies API and WebSocket traffic to the local stack. If you changed the Compose entrypoint port, set the same `ENTRYPOINT_PORT` in the shell that launches Vite.

```sh
cd frontend
npm ci
npm run dev
```

Run backend tests from the repository root with Go 1.24 or newer.

```sh
(cd backend && go test -race ./...)
```

Run frontend checks from `frontend/` after installing dependencies. The Playwright test targets the running deployment, toggles night mode in one tab, verifies the change in another, and restores the previous value.

```sh
npm run lint
npx vitest run
npx playwright install chromium
PLAYWRIGHT_BASE_URL=http://localhost npx playwright test
```
