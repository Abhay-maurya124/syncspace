import mongoose from "mongoose";

const sprintSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  goal: { type: String, default: "", trim: true, maxlength: 2000 },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Document",
    required: true,
    index: true,
  },
  workspaceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "WorkSpace",
    required: true,
    index: true,
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ["planned", "active", "completed"],
    default: "planned",
    index: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
}, { timestamps: true });

sprintSchema.index({ documentId: 1, startDate: 1 });
sprintSchema.index({ workspaceId: 1, status: 1 });

export const Sprint = mongoose.models.Sprint || mongoose.model("Sprint", sprintSchema);
