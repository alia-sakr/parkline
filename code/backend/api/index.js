// Vercel serverless entry point: reuses one MongoDB connection across requests.
const mongoose = require("mongoose");
const app = require("../app");

let conn = null;
async function connect() {
  if (!conn) conn = mongoose.connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 10000 });
  try { await conn; } catch (e) { conn = null; throw e; }
}

module.exports = async (req, res) => {
  if (!process.env.JWT_SECRET) return res.status(500).json({ message: "Server not configured." });
  try {
    await connect();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    return res.status(503).json({ message: "Database unavailable, try again shortly." });
  }
  return app(req, res);
};
