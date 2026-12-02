import mongoose from "mongoose";

// Single saved profile (the latest analyzed one), used by the job matcher.
const profileSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    targetRole: { type: String, default: "" },
    profile: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export default mongoose.model("Profile", profileSchema);
