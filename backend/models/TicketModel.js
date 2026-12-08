import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema({
  ticketNumber: { type: Number, required: true, min: 1 },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, default: "", maxlength: 20000 },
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
  sprintId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Sprint",
    default: null,
    index: true,
  },
  assigneeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  status: {
    type: String,
    enum: ["backlog", "todo", "in_progress", "in_review", "done"],
    default: "todo",
    index: true,
  },
  priority: {
    type: String,
    enum: ["low", "medium", "high", "urgent"],
    default: "medium",
  },
  dueDate: { type: Date, default: null },
  labels: { type: [String], default: [] },
  position: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

ticketSchema.index({ documentId: 1, ticketNumber: 1 }, { unique: true });
ticketSchema.index({ documentId: 1, status: 1, position: 1 });
ticketSchema.index({ documentId: 1, sprintId: 1, status: 1 });
ticketSchema.index({ workspaceId: 1, assigneeId: 1, status: 1 });

export const Ticket = mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);
