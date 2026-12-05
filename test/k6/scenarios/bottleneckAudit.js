import http from 'k6/http';
import { check, sleep } from 'k6';
import { ENV } from '../config/env.js';

export function auditEndpoints(setupData) {
  const headers = { Authorization: `Bearer ${setupData.adminToken}` };

  const endpoints = [
    { name: 'GET /products', method: 'GET', url: `${ENV.BASE_URL}/products?page=1&limit=20` },
    { name: 'GET /search/products', method: 'GET', url: `${ENV.BASE_URL}/search/products?q=Notebook` },
    { name: 'GET /products/:id/stock', method: 'GET', url: `${ENV.BASE_URL}/products/${setupData.sampleProductId}/stock` },
    { name: 'GET /orders', method: 'GET', url: `${ENV.BASE_URL}/orders`, headers },
    { name: 'GET /categories', method: 'GET', url: `${ENV.BASE_URL}/categories` },
  ];

  for (const ep of endpoints) {
    const res = http.get(ep.url, { headers: ep.headers || {}, tags: { endpoint: ep.name } });
    check(res, {
      [`${ep.name} - status 200`]: (r) => r.status === 200,
      [`${ep.name} - SLO < 400ms`]: (r) => r.timings.duration < 400,
    });
    sleep(0.5);
  }
}
