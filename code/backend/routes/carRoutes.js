const express = require("express");
const router = express.Router();
const Car = require("../models/car");
const { requireOwnQr } = require("../middleware/auth");

router.get("/car-info/:qrId", requireOwnQr(), async (req, res) => {
  try {
    const car = await Car.findOne({ qrId: req.params.qrId });

    if (!car) {
      return res.status(404).json({
        status: "error",
        message: "Car not found"
      });
    }

    res.json({
      status: "success",
      message: "Car found",
      data: car
    });

  } catch (error) {
    res.status(500).json({
      status: "error",
      message: "Error fetching car info",
      data: error.message
    });
  }
});

router.get("/scan/:qrId", async (req, res) => {
  try {
    const { qrId } = req.params;
    const car = await Car.findOne({ qrId });

    if (!car) {
      return res.status(404).json({ error: "Car not found" });
    }

    // Public: shown to anyone who scans the car's QR code.
    res.json({
      carBrand: car.carBrand,
      carModel: car.carModel,
      carColor: car.carColor,
      plateNumber: car.plateNumber,
      qrId: car.qrId,
      msg: "QR scan successful"
    });
  } catch (error) {
    res.status(500).json({ error: "Error scanning QR" });
  }
});

module.exports = router;
