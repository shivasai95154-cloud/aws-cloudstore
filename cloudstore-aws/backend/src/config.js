require("dotenv").config();

const required = ["DB_PRIMARY_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN || "*",
  db: {
    primaryHost: process.env.DB_PRIMARY_HOST,
    readHost: process.env.DB_READ_HOST || process.env.DB_PRIMARY_HOST,
    port: Number(process.env.DB_PORT || 3306),
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10)
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    tls: String(process.env.REDIS_TLS || "false").toLowerCase() === "true"
  },
  ttl: {
    products: Number(process.env.CACHE_TTL_PRODUCTS || 60),
    product: Number(process.env.CACHE_TTL_PRODUCT || 120),
    stats: Number(process.env.CACHE_TTL_STATS || 30)
  }
};
