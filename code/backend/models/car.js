const mongoose = require("mongoose");

const carSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  qrId: {
    type: String,
    required: true,
    unique: true
  },

  plateNumber: {
    type: String,
    required: true
  },

  carBrand: {
    type: String,
    required: true
  },

  carModel: {
    type: String,
    required: true
  },

  carColor: {
    type: String,
    required: true
  },

  qrImage: {
    type: String,
    required: true
  },

  // Sample car used by the demo accounts
  isDemo: {
    type: Boolean,
    default: false
  }
});

module.exports = mongoose.model("Car", carSchema);
