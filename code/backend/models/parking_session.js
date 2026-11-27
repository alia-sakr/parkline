const mongoose = require("mongoose");

const parkingSessionSchema = new mongoose.Schema({
  car: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Car", 
    required: true 
  },
  startTime: { 
    type: Date, 
    default: Date.now 
  },
  endTime: { 
    type: Date,
    default: null // null while the car is still parked
  },
  durationMinutes: {
    type: Number
  },
  fee: { 
    type: Number, 
    default: 0 
  },
  paid : {
    type : Boolean,
    default : false
  }
});

module.exports = mongoose.model("ParkingSession", parkingSessionSchema);