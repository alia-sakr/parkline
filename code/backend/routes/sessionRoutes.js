const express = require("express");
const router = express.Router();
const Car = require("../models/car");
const ParkingSession = require("../models/parking_session");
const { requireOwnQr, requireRole } = require("../middleware/auth");
const { calculateFee } = require("../fees");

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

      // Paid, Unpaid (left but not paid yet) or Active (still parked)
      const status = s.paid ? "Paid" : exitTime ? "Unpaid" : "Active";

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
const gate = requireRole("guard", "admin");

// Finds the car and its open session (endTime null = still parked).
// The demo guard can only work with the demo cars, never real users' cars.
async function findCarForGate(req) {
  const car = await Car.findOne({ qrId: String(req.params.qrId) });
  if (!car || (req.user.demo && !car.isDemo)) return { car: null, session: null };
  const session = await ParkingSession.findOne({ car: car._id, endTime: null });
  return { car, session };
}

function carNotFound(res) {
  return res.status(404).json({ status: "error", message: "Car not found" });
}

router.post("/start-session/:qrId", gate, async (req, res) => {
  try {
    const { car, session } = await findCarForGate(req);
    if (!car) return carNotFound(res);
    if (session) {
      return res.status(409).json({ status: "error", message: "This car is already parked" });
    }

    const created = await ParkingSession.create({ car: car._id, startTime: new Date() });
    res.json({ status: "success", message: "Parking session started", data: created });
  } catch (error) {
    console.error("POST /start-session error:", error);
    res.status(500).json({ status: "error", message: "Error starting session" });
  }
});

router.put("/end-session/:qrId", gate, async (req, res) => {
  try {
    const { car, session } = await findCarForGate(req);
    if (!car) return carNotFound(res);
    if (!session) {
      return res.status(404).json({ status: "error", message: "No active session found" });
    }

    session.endTime = new Date();
    const diffMs = session.endTime - new Date(session.startTime);
    session.durationMinutes = diffMs > 0 ? Math.ceil(diffMs / 60000) : 0;
    session.fee = calculateFee(session.durationMinutes);
    await session.save();

    res.json({ status: "success", message: "Parking session ended", data: session });
  } catch (error) {
    console.error("PUT /end-session error:", error);
    res.status(500).json({ status: "error", message: "Error ending session" });
  }
});

router.get("/gate-scan/:qrId", gate, async (req, res) => {
  try {
    const { car, session } = await findCarForGate(req);
    if (!car) return carNotFound(res);

    const carInfo = {
      qrId: car.qrId,
      plateNumber: car.plateNumber,
      carBrand: car.carBrand,
      carModel: car.carModel,
      carColor: car.carColor,
    };
    if (!session) {
      return res.json({ status: "entering", message: "Car is entering", data: carInfo, car: carInfo });
    }
    return res.json({ status: "exiting", message: "Car is exiting", data: session, car: carInfo });
  } catch (error) {
    console.error("GET /gate-scan error:", error);
    res.status(500).json({ status: "error", message: "Error scanning QR" });
  }
});

module.exports = router;

