function integer(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer from ${min} to ${max}, got "${raw}"`);
  }
  return value;
}

export function loadConfig() {
  return {
    port: integer("PORT", 3000, 0, 65535),
    databasePath: process.env.DATABASE_PATH || `${import.meta.dirname}/../data/bible.db`,
    rateLimitPerMinute: integer("RATE_LIMIT_PER_MINUTE", 60, 1, 1_000_000),
    // Number of reverse proxies in front of the app. Leave at 0 when exposed
    // directly, otherwise clients could spoof their IP and dodge the rate limit.
    trustProxyHops: integer("TRUST_PROXY_HOPS", 0, 0, 10),
  };
}
