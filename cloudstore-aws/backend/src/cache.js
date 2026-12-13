const Redis = require("ioredis");
const config = require("./config");

let redis = null;
let redisReady = false;

if (config.redis.host) {
  const options = {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy(times) { return Math.min(times * 500, 5000); }
  };
  if (config.redis.tls) options.tls = {};
  redis = new Redis(options);
  redis.on("ready", () => { redisReady = true; console.log("Redis connected"); });
  redis.on("end", () => { redisReady = false; });
  redis.on("error", (err) => { redisReady = false; console.error("Redis:", err.message); });
  redis.connect().catch(err => console.error("Redis initial connection:", err.message));
}

async function getJson(key) {
  if (!redis || !redisReady) return null;
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch (err) {
    console.error("Redis GET failed:", err.message);
    return null;
  }
}

async function setJson(key, value, ttlSeconds) {
  if (!redis || !redisReady) return false;
  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
    return true;
  } catch (err) {
    console.error("Redis SET failed:", err.message);
    return false;
  }
}

async function invalidateProductCaches(productId) {
  if (!redis || !redisReady) return;
  try {
    const listKeys = await redis.keys("cloudstore:products:list:*");
    const keys = [...listKeys, "cloudstore:dashboard:stats"];
    if (productId) keys.push(`cloudstore:products:item:${productId}`);
    if (keys.length) await redis.del(...keys);
  } catch (err) {
    console.error("Redis invalidation failed:", err.message);
  }
}

async function status() {
  if (!redis) return "not_configured";
  if (!redisReady) return "disconnected";
  try { await redis.ping(); return "connected"; }
  catch { return "disconnected"; }
}

module.exports = { getJson, setJson, invalidateProductCaches, status };
