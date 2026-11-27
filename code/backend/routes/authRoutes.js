const express = require("express");
const router = express.Router();

const User = require("../models/user");
const Car = require("../models/car");

const QRCode = require("qrcode");
const bcrypt = require("bcryptjs");
const { signToken } = require("../middleware/auth");
const { demoLogin } = require("../demo");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateQrId() {
  return "QR" + Math.floor(100000 + Math.random() * 900000);
}

router.post("/signup", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      carBrand,
      carModel,
      carColor,
      plateNumber
    } = req.body;

    if (
      !name ||
      !email ||
      !password ||
      !carBrand ||
      !carModel ||
      !carColor ||
      !plateNumber
    ) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const qrId = generateQrId();
    const qrImage = await QRCode.toDataURL(qrId);

    const passwordHash = await bcrypt.hash(String(password), 10);

    const newUser = await User.create({
      name,
      email: cleanEmail,
      password: passwordHash
    });

    const newCar = await Car.create({
      user: newUser._id,
      carBrand,
      carModel,
      carColor,
      plateNumber,
      qrId,
      qrImage
    });

    res.json({
      success: true,
      message: "User & Car registered successfully",
      token: signToken(newUser, newCar),
      user: {
        name,
        email: cleanEmail,
        qrId,
        carBrand,
        carModel,
        carColor,
        plateNumber,
        qrImage
      }
    });

  } catch (error) {
    console.error("SIGNUP ERROR:", error);

    if (error.code === 11000) {
      return res.status(400).json({ error: "Email already exists" });
    }

    res.status(500).json({ error: "Signup failed. Please try again." });
  }
});


router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase(), isDemo: { $ne: true } });
    const stored = user && user.password ? String(user.password) : "";
    let valid = false;
    if (stored.startsWith("$2")) {
      valid = await bcrypt.compare(String(password), stored);
    } else if (stored && stored === String(password)) {
      // Account created before passwords were hashed: upgrade it now.
      valid = true;
      user.password = await bcrypt.hash(String(password), 10);
      await user.save();
    }
    if (!valid) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    const role = user.role || "driver";
    const car = await Car.findOne({ user: user._id });
    // Drivers need a registered car; guard and admin accounts do not.
    if (!car && role === "driver") {
      return res.status(404).json({ error: "Car not found for this user" });
    }

    res.json({
      success: true,
      token: signToken(user, car),
      user: {
        name: user.name,
        email: user.email,
        role,

        qrId: car ? car.qrId : null,
        plateNumber: car ? car.plateNumber : null,
        carBrand: car ? car.carBrand : null,
        carModel: car ? car.carModel : null,
        carColor: car ? car.carColor : null,
        qrImage: car ? car.qrImage : null
      }
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({ error: "Login error" });
  }
});

// "Try the demo": logs straight into the shared demo driver or demo guard account.
router.post("/demo", async (req, res) => {
  try {
    const role = req.body && req.body.role === "guard" ? "guard" : "driver";
    const result = await demoLogin(role);
    if (!result) return res.status(503).json({ error: "The demo isn't available right now." });
    const { user, car } = result;

    res.json({
      success: true,
      token: signToken(user, car),
      user: {
        name: user.name,
        email: user.email,
        role: user.role,
        isDemo: true,
        qrId: car ? car.qrId : null,
        plateNumber: car ? car.plateNumber : null,
        carBrand: car ? car.carBrand : null,
        carModel: car ? car.carModel : null,
        carColor: car ? car.carColor : null,
        qrImage: car ? car.qrImage : null
      }
    });
  } catch (error) {
    console.error("DEMO LOGIN ERROR:", error);
    res.status(500).json({ error: "Could not start the demo. Please try again." });
  }
});

module.exports = router;
