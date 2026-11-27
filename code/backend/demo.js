// Demo mode: two ready-made accounts (a driver and a gate scanner) with sample data,
// so visitors can try ParkLine without signing up. Everything here touches only
// demo records (isDemo: true); real users' data is never read or changed.
const crypto = require("crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const QRCode = require("qrcode");

const User = require("./models/user");
const Car = require("./models/car");
const ParkingSession = require("./models/parking_session");
const Payment = require("./models/payment");
const Message = require("./models/message");
const { calculateFee } = require("./fees");

const DEMO_USERS = {
  driver: { email: "driver@demo.parkline", name: "Sara (demo driver)", role: "driver" },
  // Uses the guard role: the gate simulator stands in for the automatic scanner.
  guard: { email: "guard@demo.parkline", name: "Gate scanner (demo)", role: "guard" },
  // Owns the other demo cars so the gate has cars to scan. Can't be logged into.
  visitors: { email: "visitors@demo.parkline", name: "Demo visitors", role: "driver" },
};

// Made-up plates; only "4242" is ever used as card digits.
const DEMO_CARS = [
  { owner: "driver", qrId: "QRDEMO01", plateNumber: "DEMO 101", carBrand: "Toyota", carModel: "Corolla", carColor: "White" },
  { owner: "visitors", qrId: "QRDEMO02", plateNumber: "DEMO 202", carBrand: "Hyundai", carModel: "Elantra", carColor: "Silver" },
  { owner: "visitors", qrId: "QRDEMO03", plateNumber: "DEMO 303", carBrand: "Kia", carModel: "Sportage", carColor: "Blue" },
];

// Past sessions for the demo driver: [days ago, entry hour, minutes parked, paid?]
const DRIVER_HISTORY = [
  [20, 8.5, 540, true],
  [18, 9, 95, true],
  [16, 13.25, 50, true],
  [13, 8.75, 480, true],
  [11, 18, 140, true],
  [9, 10.5, 35, true],
  [7, 8.25, 515, true],
  [5, 14, 75, true],
  [3, 9.5, 205, true],
  [1, 17.5, 65, false], // left unpaid so the Pay button can be tried
];

const DRIVER_MESSAGES = [
  [6, "Hi, your headlights were still on when I passed your car."],
  [2, "Sorry, I parked a bit close to you. Leaving in 10 minutes."],
];

const Meta =
  mongoose.models.DemoMeta ||
  mongoose.model("DemoMeta", new mongoose.Schema({ _id: String, resetAt: Date }), "demometa");

function at(daysAgo, hour, base = new Date()) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() + hour * 3600000);
}

async function ensureDemoUser(key) {
  const u = DEMO_USERS[key];
  const existing = await User.findOne({ email: u.email });
  if (existing) return existing;
  // Random password nobody knows: demo accounts are only reached through "Try the demo".
  const password = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
  return User.create({ ...u, password, isDemo: true });
}

// Rebuild all demo data from scratch.
async function resetDemoData() {
  const users = {};
  for (const key of Object.keys(DEMO_USERS)) users[key] = await ensureDemoUser(key);

  const cars = {};
  for (const c of DEMO_CARS) {
    const qrImage = await QRCode.toDataURL(c.qrId);
    cars[c.qrId] = await Car.findOneAndUpdate(
      { qrId: c.qrId },
      { user: users[c.owner]._id, qrId: c.qrId, plateNumber: c.plateNumber, carBrand: c.carBrand,
        carModel: c.carModel, carColor: c.carColor, qrImage, isDemo: true },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const carIds = Object.values(cars).map((c) => c._id);
  const oldSessions = await ParkingSession.find({ car: { $in: carIds } }).select("_id").lean();
  await Payment.deleteMany({ session_id: { $in: oldSessions.map((s) => s._id) } });
  await ParkingSession.deleteMany({ car: { $in: carIds } });
  await Message.deleteMany({ qrId: { $in: DEMO_CARS.map((c) => c.qrId) } });

  const now = new Date();
  const driverCar = cars.QRDEMO01;
  for (const [daysAgo, hour, minutes, paid] of DRIVER_HISTORY) {
    const startTime = at(daysAgo, hour, now);
    const endTime = new Date(startTime.getTime() + minutes * 60000);
    const fee = calculateFee(minutes);
    const session = await ParkingSession.create({
      car: driverCar._id, startTime, endTime, durationMinutes: minutes, fee, paid,
    });
    if (paid) {
      await Payment.create({
        session_id: session._id,
        amount: fee,
        method: "card-mock",
        card_last4: "4242",
        created_at: new Date(endTime.getTime() + 3 * 60000),
      });
    }
  }

  // One visitor car is parked right now (it can drive out),
  // the other is outside (it can drive in).
  await ParkingSession.create({ car: cars.QRDEMO02._id, startTime: new Date(now.getTime() - 95 * 60000) });

  for (const [daysAgo, text] of DRIVER_MESSAGES) {
    await Message.create({ qrId: driverCar.qrId, message: text, time: at(daysAgo, 12, now) });
  }

  await Meta.updateOne({ _id: "demo" }, { resetAt: now }, { upsert: true });
  return { users, cars };
}

// Reset once a day: the first demo login after midnight (UTC) rebuilds the data,
// so whatever visitors changed the day before is undone.
async function ensureDemoFresh() {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);

  const users = await User.countDocuments({ isDemo: true, email: { $in: Object.values(DEMO_USERS).map((u) => u.email) } });
  const meta = await Meta.findById("demo").lean();
  if (users === Object.keys(DEMO_USERS).length && meta && meta.resetAt >= midnight) return;

  // Claim the reset so two visitors arriving together don't both rebuild.
  let claimed;
  try {
    claimed = await Meta.findOneAndUpdate(
      { _id: "demo", $or: [{ resetAt: { $lt: midnight } }, { resetAt: null }] },
      { resetAt: new Date() },
      { upsert: !meta, new: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err; // another request created it first
  }
  if (!claimed && users === Object.keys(DEMO_USERS).length) return; // someone else is resetting
  try {
    await resetDemoData();
  } catch (err) {
    // Let the next demo login try again instead of waiting until tomorrow.
    await Meta.updateOne({ _id: "demo" }, { resetAt: null }).catch(() => {});
    throw err;
  }
}

async function demoLogin(role) {
  if (role !== "driver" && role !== "guard") return null;
  await ensureDemoFresh();
  const user = await User.findOne({ email: DEMO_USERS[role].email, isDemo: true });
  if (!user) return null;
  if (user.name !== DEMO_USERS[role].name) {
    user.name = DEMO_USERS[role].name; // keep the display name in step with this file
    await user.save();
  }
  const car = role === "driver" ? await Car.findOne({ user: user._id }) : null;
  return { user, car };
}

module.exports = { resetDemoData, ensureDemoFresh, demoLogin, DEMO_USERS, DEMO_CARS };
