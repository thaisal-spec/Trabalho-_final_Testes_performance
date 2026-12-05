function randomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function generateUniqueUser() {
  const uniqueId = `${Date.now()}_${__VU}_${__ITER}_${randomString(5)}`;
  return {
    name: `User ${uniqueId}`,
    email: `perf_${uniqueId}@ecommerce.local`,
    password: `Pass@${randomString(8)}`,
  };
}
