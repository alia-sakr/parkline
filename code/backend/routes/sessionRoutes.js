const express = require("express");
const router = express.Router();
const Car = require("../models/car");
const ParkingSession = require("../models/parking_session");
const { requireOwnQr, requireRole } = require("../middleware/auth");

router.get("/sessions/by-qr/:qrId", requireOwnQr(), async (req, res) => {
  try {
    const qrId = req.params.qrId;

    const car = await Car.findOne({ $or: [{ qrId }, { qr_id: qrId }] });
    if (!car) return res.status(404).json({ error: "Car not found" });

    const sessions = await ParkingSession.find({ car: car._id }).sort({ startTime: -1 }).lean();

    const normalized = sessions.map((s) => {
      const rawEntry = s.startTime ?? s.entryTime ?? s.entry ?? s.entry_at ?? null;
      const rawExit = s.endTime ?? s.exitTime ?? s.exit ?? s.exit_at ?? null;

      const entryTime = rawEntry ? (rawEntry instanceof Date ? rawEntry.toISOString() : new Date(rawEntry).toISOString()) : null;
      const exitTime = rawExit ? (rawExit instanceof Date ? rawExit.toISOString() : new Date(rawExit).toISOString()) : null;

      let durationMinutes = null;
      if (typeof s.durationMinutes === "number") {
        durationMinutes = s.durationMinutes;
      } else if (typeof s.duration === "number") {
        durationMinutes = s.duration;
      } else if (entryTime && exitTime) {
        const diffMs = new Date(exitTime) - new Date(entryTime);
        durationMinutes = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60)) : 0;
      }

      const fee = (typeof s.fee === "number")
        ? s.fee
        : (s.metadata && typeof s.metadata.fee === "number"
          ? s.metadata.fee
          : (s.amount != null ? Number(s.amount) : null));

      let status = s.status || (s.paid ? "Paid" : null);
      if (!status) status = s.paid ? "Paid" : "Active";
      if (typeof status === "string") status = status.charAt(0).toUpperCase() + status.slice(1);

      return {
        ...s,
        entryTime,
        exitTime,
        durationMinutes,
        fee,
        status,
      };
    });

    return res.json(normalized);
  } catch (err) {
    console.error("GET /sessions/by-qr/:qrId error:", err);
    return res.status(500).json({ error: "Server error loading sessions" });
  }
});

// Gate operations: only guard or admin accounts.
router.post("/start-session/:qrId", requireRole("guard", "admin"), async (req, res) => {
  try {
    const qrId = req.params.qrId;
    const car = await Car.findOne({ $or: [{ qrId }, { qr_id: qrId }] });

    if (!car) {
      return res.status(404).json({
        status: "error",
        message: "Car not found",
      });
    }

    const now = new Date();
    const session = new ParkingSession({
      car: car._id,
      entryTime: now,
      startTime: now, 
    });

    await session.save();

    res.json({
      status: "success",
      message: "Parking session started",
      data: session,
    });
  } catch (error) {
    console.error("POST /start-session error:", error);
    res.status(500).json({
      status: "error",
      message: "Error starting session",
      data: error.message,
    });
  }
});

router.put("/end-session/:qrId", requireRole("guard", "admin"), async (req, res) => {
  try {
    const qrId = req.params.qrId;
    const car = await Car.findOne({ $or: [{ qrId }, { qr_id: qrId }] });
    if (!car) {
      return res.status(404).json({
        status: "error",
        message: "Car not found",
      });
    }

    const session = await ParkingSession.findOne({
      car: car._id,
      $or: [{ exitTime: null }, { endTime: null }, { exitTime: { $exists: false } }, { endTime: { $exists: false } }],
    });

    if (!session) {
      return res.status(404).json({
        status: "error",
        message: "No active session found",
      });
    }

    const now = new Date();
    session.exitTime = now;
    session.endTime = now;

    const entry = session.entryTime ?? session.startTime ?? session.entry ?? null;
    const diffMs = entry ? (new Date(now) - new Date(entry)) : 0;
    const durationMinutes = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60)) : 0;

    session.durationMinutes = durationMinutes;
    session.fee = Math.ceil(durationMinutes) * 10;

    await session.save();

    res.json({
      status: "success",
      message: "Parking session ended",
      data: session,
    });
  } catch (error) {
    console.error("PUT /end-session error:", error);
    res.status(500).json({
      status: "error",
      message: "Error ending session",
      data: error.message,
    });
  }
});

router.get("/gate-scan/:qrId", requireRole("guard", "admin"), async (req, res) => {
  try {
    const qrId = req.params.qrId;
    const car = await Car.findOne({ $or: [{ qrId }, { qr_id: qrId }] });

    if (!car) {
      return res.status(404).json({
        status: "error",
        message: "Car not found",
      });
    }

    const session = await ParkingSession.findOne({
      car: car._id,
      $or: [{ exitTime: null }, { endTime: null }, { exitTime: { $exists: false } }, { endTime: { $exists: false } }],
    });

    if (!session) {
      return res.json({
        status: "entering",
        message: "Car is entering",
        data: car,
      });
    }

    return res.json({
      status: "exiting",
      message: "Car is exiting",
      data: session,
    });
  } catch (error) {
    console.error("GET /scan/:qrId error:", error);
    res.status(500).json({
      status: "error",
      message: "Error scanning QR",
      data: error.message,
    });
  }
});

module.exports = router;

