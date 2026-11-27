const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String, // bcrypt hash
  role: { type: String, enum: ["driver", "guard", "admin"], default: "driver" },
  isDemo: { type: Boolean, default: false }, // shared "Try the demo" account
  qrId: String,
  carType: String,
  plateNumber: String,
  qrImage: String  
});

module.exports = mongoose.models.User || mongoose.model("User", UserSchema);
