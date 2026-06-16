import http from 'k6/http';
import { sleep } from 'k6';

export const options = {
  scenarios: {
    constant_request_rate: {
      executor: 'constant-arrival-rate',
      rate: 9, // Target: ~540 orders per minute (Sustains the >500/min benchmark requirement)
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_duration: ['p(99)<50'], // Target: p99 latency < 50ms
  },
};

export default function () {
  const url = 'http://localhost:8000/orders';
  
  // Setup bounding box for random location distributions around Bangalore
  const resLat = 12.90 + Math.random() * 0.15;
  const resLng = 77.50 + Math.random() * 0.20;
  const delLat = 12.90 + Math.random() * 0.15;
  const delLng = 77.50 + Math.random() * 0.20;

  const payload = JSON.stringify({
    restaurant_lat: resLat,
    restaurant_lng: resLng,
    delivery_lat: delLat,
    delivery_lng: delLng,
  });

  const params = {
    headers: { 'Content-Type': 'application/json' },
  };

  http.post(url, payload, params);
}
