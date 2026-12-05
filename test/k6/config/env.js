export const ENV = {
  BASE_URL: __ENV.BASE_URL || 'http://localhost:3000',
  ADMIN_EMAIL: __ENV.ADMIN_EMAIL || 'admin@ecommerce.local',
  ADMIN_PASSWORD: __ENV.ADMIN_PASSWORD || '123456',
};

export const THRESHOLDS = {
  // SLO exigido: latência p(95) abaixo de 400ms
  http_req_duration: ['p(95)<400'],
  // Taxa de falhas HTTP abaixo de 5%
  http_req_failed: ['rate<0.05'],
  // Checks devem passar em mais de 95% das execuções
  checks: ['rate>0.95'],
  // Métricas customizadas
  checkout_duration: ['p(95)<400'],
  search_duration: ['p(95)<400'],
  business_errors: ['rate<0.05'],
};
