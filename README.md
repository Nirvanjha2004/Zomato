# Real-Time Intelligent Order-to-Rider Assignment Engine

High-performance real-time geospatial optimization matching mechanics built on Node.js, Fastify, Redis 7, and PostgreSQL. This project is a backend engineering portfolio piece demonstrating real-time geo-spatial matching, order batching, and high-throughput benchmarking inspired by modern food delivery platforms.

## System Architecture Blueprint

### High-Level Overview

```mermaid
graph TB
    Client["Client / k6 Load Tester<br/>POST /orders"] --> Fastify["Fastify API<br/>Node.js + Zod Validation"]
    Simulator["Rider Simulator<br/>Drifts GPS every 3s"] --> Redis
    Simulator --> Postgres

    Fastify --> Redis["Redis 7 GEO<br/>riders_geo Sorted Set<br/>O(log N) Skiplist"]
    Fastify --> BatchEngine["Batch Vector Engine<br/>cos(θ) > 0.5 → 60° Window"]
    Fastify --> Postgres["PostgreSQL 15 + Prisma<br/>ACID Transactions"]
    
    Redis -- "GEOSEARCH 5km COUNT 20" --> Fastify
    BatchEngine -- "Batch Candidate?" --> Fastify
    Postgres -- "Rider Profiles + Assignment" --> Fastify

    Fastify -- "PUBLISH assignment_events" --> RedisPubSub["Redis Pub/Sub"]
    RedisPubSub -- "SSE Stream" --> Dashboard["Live Dashboard<br/>Leaflet Map + Metrics"]
    Postgres -- "GET /metrics, /riders" --> Dashboard

    style Fastify fill:#0ea5e9,stroke:#0284c7,color:#fff
    style Redis fill:#dc2626,stroke:#991b1b,color:#fff
    style Postgres fill:#336791,stroke:#1e3a5f,color:#fff
    style BatchEngine fill:#f59e0b,stroke:#b45309,color:#fff
    style Dashboard fill:#16a34a,stroke:#14532d,color:#fff
```

### Request Lifecycle (Sequence)

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Fastify API
    participant R as Redis GEO
    participant B as Batch Engine
    participant P as PostgreSQL
    participant D as Dashboard (SSE)

    C->>F: POST /orders {restaurant, delivery}
    F->>P: CREATE Order (pending)
    F->>R: GEOSEARCH FROMLONLAT BYRADIUS 5km COUNT 20 ASC
    R-->>F: [riderIds] sorted by distance
    F->>P: FIND riders WHERE id IN (...) AND activeOrderCount < 2
    P-->>F: candidateRiders
    F->>B: findBatchCandidate (busy riders, 500m + cosθ > 0.5)
    B->>P: fetch activeOrder for each busy rider
    B-->>F: batchedRider OR null
    alt Batched Rider Found
        F->>P: TRANSACTION [order→assigned, rider increment, assignment batched=true]
    else No Batch - Free Rider Available
        F->>P: TRANSACTION [order→assigned, rider increment, assignment batched=false]
    else No Rider
        F->>R: LPUSH dead_letter_queue
        F-->>C: 200 {status: pending}
    end
    F->>R: PUBLISH assignment_events
    R->>D: SSE → data: {rider, latency, is_batched}
    F-->>C: 201 {order_id, rider_id, latency_ms}
```

### Data Flow

```mermaid
flowchart LR
    subgraph Ingestion
        A[Incoming Order]
    end
    subgraph Matching Engine
        B[GEO Index Lookup<br/>O(log N)]
        C[Hydrate Profiles]
        D[Direction Check<br/>Dot Product]
        E{Batch?}
        F[Closest Free Rider]
    end
    subgraph Persistence
        G[(PostgreSQL<br/>ACID Commit)]
        H[(Redis<br/>GEO + PubSub)]
    end
    subgraph Observability
        I[SSE /metrics]
        J[Dashboard]
        K[k6 Benchmark<br/>540 req/min]
    end

    A --> B --> C --> D --> E
    E -- Yes --> G
    E -- No --> F --> G
    G --> H --> I --> J
    K -.-> A
```

## Why This System Architecture Design Is Complex

**Efficient Geospatial Joins (VRP Context):** Doing radial math lookups inside standard transactional databases introduces high performance degradations at horizontal scale. This system handles lookups in $O(\log N)$ time using Redis discrete Geospatial Skiplists (GEOSEARCH).

**Directional Compatibility Batching:** Simple radial checks can assign orders to riders heading in the opposite direction. To fix this, this system builds a vector orientation model using a standard geometric dot product equation:

$$\cos(\theta) = \frac{\mathbf{v_1} \cdot \mathbf{v_2}}{\|\mathbf{v_1}\| \|\mathbf{v_2}\|}$$

If $\cos(\theta) > 0.5$, the delivery routes match a safe $\le 60^\circ$ direction alignment window, making the order safe to batch.

---

## 🚀 Step-by-Step Setup Guide

### 1. Prerequisites
Ensure you have the following installed on your machine:
*   **Docker & Docker Compose** (For running the PostgreSQL and Redis databases)
*   **Node.js (v20+)**
*   **k6** (For running the high-throughput benchmarking suite)

### 2. Environment Configuration
Clone the repository and set up your local environment file:
```bash
cp .env.example .env
```
*(The defaults in `.env` are pre-configured to run perfectly with the local Docker setup)*

### 3. Install Dependencies
Install all required Node modules:
```bash
npm install
```

### 4. Spin Up Infrastructure
Start the PostgreSQL and Redis containers in the background:
```bash
docker compose up -d postgres redis
```
*(Wait a few seconds for the database containers to become healthy before proceeding)*

### 5. Initialize the Database
Run the initial Prisma migration to create the relational schema inside PostgreSQL:
```bash
npm run prisma:migrate
```

### 6. Seed the Spatial Data
Populate the database and Redis GEO index with 200 simulated riders based in a realistic bounding box (e.g., Bangalore):
```bash
npm run seed
```

### 7. Launch the Engine & Simulators
Start both the core assignment API and the geospatial rider simulator:
```bash
docker compose up -d api simulator
```
*   **The API** will bind to `http://localhost:8000`
*   **The Simulator** will continuously alter rider availability and drift their GPS coordinates inside Redis to mimic real-world traffic.

---

## ⚡ Benchmarking & Load Testing

This engine includes a complete performance benchmark written in `k6`. It pushes a massive volume of synthetic geospatial order data into the Fastify API to measure allocation latency and throughput limits.

To run the benchmarking suite, ensure you have `k6` installed locally (e.g., via `winget install k6` on Windows or `brew install k6` on macOS), then run:

```bash
npm run benchmark
```

**Expected Outcome:**
You will see a live graphical terminal output evaluating:
*   **Execution Throughput:** Must sustain `>= 500 orders/min`
*   **p50 Average Latency:** Targets `< 10ms`
*   **p95 Allocation Latency:** Targets `< 25ms`
*   **p99 Allocation Latency:** Targets `< 50ms`

---

## 🛠️ API Reference

### Create an Order (Triggers Match Engine)
`POST /orders`
```json
{
  "restaurant_lat": 12.9234,
  "restaurant_lng": 77.5342,
  "delivery_lat": 12.9456,
  "delivery_lng": 77.5678
}
```

### Query Engine State
*   **Fetch Live System Metrics:** `GET /metrics`
*   **Fetch Active Riders:** `GET /riders`
*   **Listen to Real-Time Assignment Events (SSE):** `GET /events`
