import http from 'k6/http';
import { check } from 'k6';
import { ENV, THRESHOLDS } from './config/env.js';
import { closedModelFlow } from './scenarios/closedModel.js';
import { openModelSearchFlow } from './scenarios/openModel.js';
import { auditEndpoints } from './scenarios/bottleneckAudit.js';

export const options = {
  thresholds: THRESHOLDS,
  scenarios: {
    // 1. Modelo Fechado (baseado em VUs com Ramp-up e Ramp-down)
    compra_modelo_fechado: {
      executor: 'ramping-vus',
      exec: 'runClosedModel',
      startVUs: 1,
      stages: [
        { duration: '15s', target: 10 }, // Ramp-up
        { duration: '30s', target: 10 }, // Platô de carga
        { duration: '15s', target: 0 },  // Ramp-down
      ],
      gracefulRampDown: '5s',
    },
    // 2. Modelo Aberto (baseado em Throughput / requisições por segundo)
    busca_modelo_aberto: {
      executor: 'constant-arrival-rate',
      exec: 'runOpenModel',
      rate: 20, // 20 iterações por segundo
      timeUnit: '1s',
      duration: '45s',
      preAllocatedVUs: 10,
      maxVUs: 50,
    },
    // 3. Auditoria de Gargalos (Bônus)
    auditoria_gargalos: {
      executor: 'per-vu-iterations',
      exec: 'runAudit',
      vus: 3,
      iterations: 5,
      startTime: '45s',
    },
  },
};

// Função setup: executada uma única vez antes dos testes
export function setup() {
  const loginRes = http.post(
    `${ENV.BASE_URL}/auth/login`,
    JSON.stringify({ email: ENV.ADMIN_EMAIL, password: ENV.ADMIN_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, { 'setup login ok': (r) => r.status === 200 });

  const productsRes = http.get(`${ENV.BASE_URL}/products?limit=1`);
  const items = productsRes.json('items') || [];
  const sampleProductId = items.length > 0 ? items[0].id : 1;

  return {
    adminToken: loginRes.json('token'),
    sampleProductId,
  };
}

export function runClosedModel(data) {
  closedModelFlow(data);
}

export function runOpenModel() {
  openModelSearchFlow();
}

export function runAudit(data) {
  auditEndpoints(data);
}
