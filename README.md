# Real-Time Intelligent Order-to-Rider Assignment Engine

High-performance real-time geospatial optimization matching mechanics built on Node.js, Fastify, Redis 7, and PostgreSQL. This project is a backend engineering portfolio piece demonstrating real-time geo-spatial matching, order batching, and high-throughput benchmarking inspired by modern food delivery platforms.

## System Architecture Blueprint

```text
  [ Incoming HTTP Order ] 
             │
             ▼
     ┌───────────────┐
     │  Fastify API  │ ──(Stream Metrics)──> [ GET /events (SSE Connection) ]
     └───────────────┘
             │
      (GEOSEARCH Index)
             │
             ▼
     ┌───────────────┐
     │  Redis 7 GEO  │ ──(Find nearby active riders within <5km radius)
     └───────────────┘
             │
   (Direction Check Matrix)
             │
             ▼
  ┌─────────────────────┐
  │ Batch Vector Engine │ ──(Compute dot product cos(θ) for multi-order matching)
  └─────────────────────┘
             │
    (DB State Mutation)
             │
             ▼
    ┌─────────────────┐
    │  PostgreSQL 15  │ ──(ACID transactional table commits via Prisma)
    └─────────────────┘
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
