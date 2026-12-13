const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const config = require("./config");
const { testDatabases } = require("./db");
const cache = require("./cache");
const products = require("./routes/products");
const stats = require("./routes/stats");

const app = express();
app.use(helmet());
app.use(cors({ origin: config.corsOrigin === "*" ? true : config.corsOrigin.split(",").map(v => v.trim()) }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", async (_req, res) => {
  let database = "disconnected";
  try { await testDatabases(); database = "connected"; } catch (err) { console.error("DB health:", err.message); }
  res.status(database === "connected" ? 200 : 503).json({
    status: database === "connected" ? "ok" : "degraded",
    database,
    redis: await cache.status(),
    readEndpointConfigured: Boolean(process.env.DB_READ_HOST)
  });
});

app.use("/api/products", products);
app.use("/api/stats", stats);

app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(config.port, "0.0.0.0", () => {
  console.log(`CloudStore API listening on port ${config.port}`);
});
