const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const app = express();
app.set("trust proxy", 1); // behind the hosting provider's proxy

// Only the frontend address(es) in FRONTEND_URL may call the API (comma-separated).
const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "100kb" }));

// Slow down password guessing: 10 login/signup attempts per 15 minutes per IP.
app.use(
  "/api/auth",
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false })
);

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api", require("./routes/carRoutes"));
app.use("/api", require("./routes/sessionRoutes"));
app.use("/api", require("./routes/paymentRoutes"));
app.use("/api", require("./routes/notificationsRoutes"));
app.use("/api", require("./routes/adminRoutes"));
app.use("/api/messages", require("./routes/messageRoutes"));

app.get("/", (req, res) => res.json({ status: "success", message: "ParkLine backend is running" }));

module.exports = app;
