import { Trend, Rate, Counter } from 'k6/metrics';

export const checkoutDuration = new Trend('checkout_duration', true);
export const searchDuration = new Trend('search_duration', true);
export const businessErrorRate = new Rate('business_errors');
export const ordersCreatedCounter = new Counter('orders_created_total');
