import http from 'k6/http';
import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { ENV } from '../config/env.js';
import { searchDuration, businessErrorRate } from '../metrics/customMetrics.js';

// Leitura de massa de dados externa via SharedArray
const searchData = new SharedArray('searchFilters', function () {
  return JSON.parse(open('../data/users.json'));
});

export function openModelSearchFlow() {
  const filter = searchData[Math.floor(Math.random() * searchData.length)];
  const url = `${ENV.BASE_URL}/search/products?q=${filter.searchTerm}&minPrice=${filter.minPrice}&maxPrice=${filter.maxPrice}`;

  const res = http.get(url);
  searchDuration.add(res.timings.duration);

  const ok = check(res, {
    'search status 200': (r) => r.status === 200,
    'latencia search <= 400ms': (r) => r.timings.duration <= 400,
  });

  businessErrorRate.add(!ok);
}
