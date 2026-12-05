import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { ENV } from '../config/env.js';
import { generateUniqueUser } from '../utils/dataGenerator.js';
import { checkoutDuration, businessErrorRate, ordersCreatedCounter } from '../metrics/customMetrics.js';

export function closedModelFlow(setupData) {
  const headers = { 'Content-Type': 'application/json' };
  const newUser = generateUniqueUser();
  let authToken = '';

  group('01. Registro Dinâmico de Usuário', () => {
    const res = http.post(`${ENV.BASE_URL}/auth/register`, JSON.stringify(newUser), { headers });
    const ok = check(res, {
      'register status 201': (r) => r.status === 201,
    });
    businessErrorRate.add(!ok);
  });

  sleep(1); // Think Time

  group('02. Autenticação e Captura de Token', () => {
    const payload = JSON.stringify({ email: newUser.email, password: newUser.password });
    const res = http.post(`${ENV.BASE_URL}/auth/login`, payload, { headers });
    const ok = check(res, {
      'login status 200': (r) => r.status === 200,
      'token presente': (r) => Boolean(r.json('token')),
    });
    if (ok) {
      authToken = res.json('token'); // Reaproveitamento de dados
    }
    businessErrorRate.add(!ok);
  });

  sleep(1); // Think Time

  if (!authToken) return;

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${authToken}`,
  };

  group('03. Adicionar Produto ao Carrinho', () => {
    // Reaproveita productId obtido no setup()
    const productId = setupData.sampleProductId || 1;
    const payload = JSON.stringify({ productId, quantity: 1 });
    const res = http.post(`${ENV.BASE_URL}/cart/items`, payload, { headers: authHeaders });

    const ok = check(res, {
      'cart add status 200/201': (r) => r.status === 200 || r.status === 201,
    });
    businessErrorRate.add(!ok);
  });

  sleep(1.5); // Think Time simulando revisão do carrinho

  group('04. Finalizar Pedido (Checkout)', () => {
    const res = http.post(`${ENV.BASE_URL}/orders`, null, { headers: authHeaders });
    checkoutDuration.add(res.timings.duration);

    const ok = check(res, {
      'order status 201': (r) => r.status === 201,
      'order id gerado': (r) => Boolean(r.json('id')),
    });

    if (ok) {
      ordersCreatedCounter.add(1);
    }
    businessErrorRate.add(!ok);
  });

  sleep(1);
}