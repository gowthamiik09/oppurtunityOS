/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import opportunityRouter from "./src/backend/routers/opportunity.js";

// Load Environment Variables
dotenv.config();

const PORT = 3000;
const HOST = "0.0.0.0";

async function startServer() {
  const app = express();

  // Express Config Middlewares
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Request logs
  app.use((req, res, next) => {
    console.log(`[OpportunityOS Engine] ${req.method} ${req.url}`);
    next();
  });

  // Mount OpportunityOS Core API Routers
  app.use("/api", opportunityRouter);

  // Health Check Endpoint
  app.get("/health", async (req, res) => {
    let pythonStatus = "OFFLINE";
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const pyRes = await fetch("http://localhost:8000/health", { signal: controller.signal });
      clearTimeout(timeoutId);
      if (pyRes.ok) {
        pythonStatus = "ONLINE";
      }
    } catch (e) {}

    res.json({
      status: "HEALTHY",
      uptime_seconds: process.uptime(),
      timestamp: new Date().toISOString(),
      services: {
        node_gateway: "ONLINE",
        python_pipeline: pythonStatus,
        database: "ONLINE"
      }
    });
  });

  app.get("/api/health", (req, res) => {
    res.redirect("/health");
  });

  // Unified Prometheus Metrics Endpoint
  app.get("/metrics", async (req, res) => {
    let metricsOutput = [
      "# HELP opportunityos_gateway_uptime_seconds Ingress gateway service uptime in seconds",
      "# TYPE opportunityos_gateway_uptime_seconds gauge",
      `opportunityos_gateway_uptime_seconds ${Math.round(process.uptime())}`,
      "",
      "# HELP opportunityos_gateway_memory_bytes Node process memory reservation size in bytes",
      "# TYPE opportunityos_gateway_memory_bytes gauge",
      `opportunityos_gateway_memory_bytes ${process.memoryUsage().heapUsed}`,
    ].join("\n");

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);
      const pyMetricsRes = await fetch("http://localhost:8000/metrics", { signal: controller.signal });
      clearTimeout(timeoutId);
      if (pyMetricsRes.ok) {
        const pyPlaintext = await pyMetricsRes.text();
        metricsOutput += "\n\n" + pyPlaintext;
      }
    } catch (e) {
      metricsOutput += "\n\n# WARNING: python_service metrics temporarily offline";
    }

    res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
    res.end(metricsOutput);
  });

  // Setup Vite Dev Server / Static Ingress
  if (process.env.NODE_ENV !== "production") {
    console.log("[OpportunityOS Engine] Configuring Vite developer middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("[OpportunityOS Engine] Running in PRODUCTION mode. Serving pre-compiled bundles.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`=========================================`);
    console.log(`🚀 OpportunityOS Gateway Online!`);
    console.log(`📡 URL: http://${HOST}:${PORT}`);
    console.log(`🛠️ Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log(`=========================================`);
  });
}

startServer().catch((e) => {
  console.error("❌ OpportunityOS ignition critical failure:", e);
});
