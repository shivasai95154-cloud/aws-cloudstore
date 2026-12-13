const express = require("express");
const { primaryPool, readPool } = require("../db");
const cache = require("../cache");
const config = require("../config");

const router = express.Router();
const listKey = (search) => `cloudstore:products:list:${encodeURIComponent(search || "all").toLowerCase()}`;

router.get("/", async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim().slice(0, 100);
    const key = listKey(search);
    const cached = await cache.getJson(key);
    if (cached) {
      res.set("X-Cache", "HIT");
      return res.json({ data: cached, source: "redis", cache: "HIT" });
    }

    const like = `%${search}%`;
    const [rows] = await readPool.execute(
      `SELECT id, name, category, description, price, stock, image_url, created_at, updated_at
       FROM products
       WHERE (? = '' OR name LIKE ? OR category LIKE ? OR description LIKE ?)
       ORDER BY created_at DESC`,
      [search, like, like, like]
    );
    await cache.setJson(key, rows, config.ttl.products);
    res.set("X-Cache", "MISS");
    res.json({ data: rows, source: "mysql_read_replica", cache: "MISS" });
  } catch (err) { next(err); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
    const key = `cloudstore:products:item:${id}`;
    const cached = await cache.getJson(key);
    if (cached) {
      res.set("X-Cache", "HIT");
      return res.json({ data: cached, source: "redis", cache: "HIT" });
    }
    const [rows] = await readPool.execute("SELECT * FROM products WHERE id = ?", [id]);
    if (!rows.length) return res.status(404).json({ error: "Product not found" });
    await cache.setJson(key, rows[0], config.ttl.product);
    res.set("X-Cache", "MISS");
    res.json({ data: rows[0], source: "mysql_read_replica", cache: "MISS" });
  } catch (err) { next(err); }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, category, description = "", price, stock = 0, image_url = "" } = req.body;
    if (!name || !category || !Number.isFinite(Number(price)) || Number(price) < 0 ||
        !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      return res.status(400).json({ error: "name, category, valid non-negative price and stock are required" });
    }
    const [result] = await primaryPool.execute(
      "INSERT INTO products (name, category, description, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)",
      [String(name).trim(), String(category).trim(), String(description), Number(price), Number(stock), String(image_url)]
    );
    await cache.invalidateProductCaches(result.insertId);
    res.status(201).json({ message: "Product created on primary database", id: result.insertId });
  } catch (err) { next(err); }
});

router.put("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, category, description = "", price, stock = 0, image_url = "" } = req.body;
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
    if (!name || !category || !Number.isFinite(Number(price)) || Number(price) < 0 ||
        !Number.isInteger(Number(stock)) || Number(stock) < 0) {
      return res.status(400).json({ error: "name, category, valid non-negative price and stock are required" });
    }
    const [result] = await primaryPool.execute(
      "UPDATE products SET name=?, category=?, description=?, price=?, stock=?, image_url=? WHERE id=?",
      [String(name).trim(), String(category).trim(), String(description), Number(price), Number(stock), String(image_url), id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: "Product not found" });
    await cache.invalidateProductCaches(id);
    res.json({ message: "Product updated on primary database", id });
  } catch (err) { next(err); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid product id" });
    const [result] = await primaryPool.execute("DELETE FROM products WHERE id = ?", [id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Product not found" });
    await cache.invalidateProductCaches(id);
    res.json({ message: "Product deleted from primary database", id });
  } catch (err) { next(err); }
});

module.exports = router;
