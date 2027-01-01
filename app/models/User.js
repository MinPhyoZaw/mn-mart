// models/User.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true },
  // Accounts predating verification have no marker. New accounts opt in at creation.
  emailVerificationRequired: Boolean,
  emailVerifiedAt: { type: Date, default: null },
  emailVerificationHash: { type: String, select: false, index: { sparse: true } },
  emailVerificationAddress: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },
  emailVerificationSentAt: { type: Date, select: false },
  phone: String,
  password: String,
  profileImage: { type: String, default: "" },

  role: {
    type: String,
    enum: ["admin", "vendor", "customer"],
    default: "customer"
  },

  resetPasswordToken: {
  type: String,
  default: null,
},

resetPasswordExpires: {
  type: Date,
  default: null,
},

}, { timestamps: true });

export default mongoose.models.User || mongoose.model("User", userSchema);
