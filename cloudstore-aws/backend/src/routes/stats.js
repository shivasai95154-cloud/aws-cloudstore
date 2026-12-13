const express = require("express");
const { readPool } = require("../db");
const cache = require("../cache");
const config = require("../config");
const router = express.Router();

router.get("/", async (_req, res, next) => {
  try {
    const key = "cloudstore:dashboard:stats";
    const cached = await cache.getJson(key);
    if (cached) {
      res.set("X-Cache", "HIT");
      return res.json({ data: cached, source: "redis", cache: "HIT" });
    }
    const [[totals]] = await readPool.query(
      "SELECT COUNT(*) AS productCount, COALESCE(SUM(stock),0) AS unitsInStock, COALESCE(AVG(price),0) AS averagePrice FROM products"
    );
    const [[categories]] = await readPool.query("SELECT COUNT(DISTINCT category) AS categoryCount FROM products");
    const data = { ...totals, ...categories };
    await cache.setJson(key, data, config.ttl.stats);
    res.set("X-Cache", "MISS");
    res.json({ data, source: "mysql_read_replica", cache: "MISS" });
  } catch (err) { next(err); }
});
module.exports = router;
