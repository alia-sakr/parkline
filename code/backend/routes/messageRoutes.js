const express = require("express");
const router = express.Router();
const Message = require("../models/message");
const Car = require("../models/car");
const { requireOwnQr } = require("../middleware/auth");

router.post("/send", async (req, res) => {
  try {
    const { qrId, message } = req.body;

    if (!qrId || !message) {
      return res.status(400).json({
        success: false,
        message: "Missing fields: qrId and message are required",
      });
    }

    if (String(message).length > 500) {
      return res.status(400).json({ success: false, message: "Message is too long (max 500 characters)" });
    }
    const car = await Car.findOne({ qrId });
    if (!car) {
      return res.status(404).json({ success: false, message: "Car not found" });
    }

    const newMessage = await Message.create({
      qrId,
      message,
    });

    res.json({
      success: true,
      message: "Message sent successfully",
      data: newMessage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Server error",
    });
  }
});

router.get("/:qrId", requireOwnQr(), async (req, res) => {
  try {
    const { qrId } = req.params;

    const messages = await Message.find({ qrId }).sort({ time: -1 });

    res.json({
      success: true,
      messages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Server error",
    });
  }
});

module.exports = router;
