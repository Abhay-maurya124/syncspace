import { Sprint } from "../models/Sprintmodel.js";
import { Ticket } from "../models/TicketModel.js";
import { getDocumentAccess } from "./documentAccess.service.js";
import { requireObjectId, requirePayloadObject, ServiceError } from "./serviceError.js";

const cleanText = (value, label, { required = false, maxLength = 2000 } = {}) => {
  if (typeof value !== "string") {
    if (!required && (value === undefined || value === null)) return "";
    throw new ServiceError(400, `${label} must be text`);
  }
  const cleaned = value.trim();
  if (required && !cleaned) throw new ServiceError(400, `${label} is required`);
  if (cleaned.length > maxLength) {
    throw new ServiceError(400, `${label} must be ${maxLength} characters or fewer`);
  }
  return cleaned;
};

const parseDate = (value, label) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new ServiceError(400, `${label} must be a valid date`);
  }
  return date;
};

const validateDateRange = (startDate, endDate) => {
  if (startDate >= endDate) {
    throw new ServiceError(400, "Sprint end date must be after its start date");
  }
};

const validStatuses = ["planned", "active", "completed"];

export const createSprint = async (documentId, userId, payload = {}) => {
  requirePayloadObject(payload);
  const { document } = await getDocumentAccess(documentId, userId, { write: true });
  const name = cleanText(payload.name, "Sprint name", { required: true, maxLength: 120 });
  const goal = cleanText(payload.goal, "Sprint goal", { maxLength: 2000 });
  const startDate = parseDate(payload.startDate, "Sprint start date");
  const endDate = parseDate(payload.endDate, "Sprint end date");
  validateDateRange(startDate, endDate);

  const status = payload.status ?? "planned";
  if (!validStatuses.includes(status)) throw new ServiceError(400, "Sprint status is invalid");

  return Sprint.create({
    name,
    goal,
    documentId: document._id,
    workspaceId: document.workspaceId,
    startDate,
    endDate,
    status,
    createdBy: userId,
  });
};

export const listSprints = async (documentId, userId) => {
  const { document } = await getDocumentAccess(documentId, userId);
  const sprints = await Sprint.find({ documentId }).sort({ startDate: 1, createdAt: 1 }).lean();
  const counts = await Ticket.aggregate([
    { $match: { documentId: document._id } },
    { $match: { sprintId: { $ne: null } } },
    { $group: { _id: "$sprintId", ticketCount: { $sum: 1 } } },
  ]);
  const countBySprint = new Map(counts.map((row) => [row._id.toString(), row.ticketCount]));

  return sprints.map((sprint) => ({
    ...sprint,
    ticketCount: countBySprint.get(sprint._id.toString()) ?? 0,
  }));
};

export const getSprint = async (documentId, sprintId, userId) => {
  await getDocumentAccess(documentId, userId);
  requireObjectId(sprintId, "Sprint ID");
  const sprint = await Sprint.findOne({ _id: sprintId, documentId });
  if (!sprint) throw new ServiceError(404, "Sprint not found in this document");
  return sprint;
};

export const updateSprint = async (documentId, sprintId, userId, payload = {}) => {
  requirePayloadObject(payload);
  await getDocumentAccess(documentId, userId, { write: true });
  requireObjectId(sprintId, "Sprint ID");
  const sprint = await Sprint.findOne({ _id: sprintId, documentId });
  if (!sprint) throw new ServiceError(404, "Sprint not found in this document");

  let changed = false;
  if (Object.hasOwn(payload, "name")) {
    sprint.name = cleanText(payload.name, "Sprint name", { required: true, maxLength: 120 });
    changed = true;
  }
  if (Object.hasOwn(payload, "goal")) {
    sprint.goal = cleanText(payload.goal, "Sprint goal", { maxLength: 2000 });
    changed = true;
  }
  if (Object.hasOwn(payload, "startDate")) {
    sprint.startDate = parseDate(payload.startDate, "Sprint start date");
    changed = true;
  }
  if (Object.hasOwn(payload, "endDate")) {
    sprint.endDate = parseDate(payload.endDate, "Sprint end date");
    changed = true;
  }
  if (Object.hasOwn(payload, "status")) {
    if (!validStatuses.includes(payload.status)) throw new ServiceError(400, "Sprint status is invalid");
    sprint.status = payload.status;
    changed = true;
  }
  if (!changed) throw new ServiceError(400, "Provide at least one sprint field to update");

  validateDateRange(sprint.startDate, sprint.endDate);
  await sprint.save();
  return sprint;
};

export const deleteSprint = async (documentId, sprintId, userId) => {
  await getDocumentAccess(documentId, userId, { write: true });
  requireObjectId(sprintId, "Sprint ID");
  const sprint = await Sprint.findOne({ _id: sprintId, documentId });
  if (!sprint) throw new ServiceError(404, "Sprint not found in this document");

  const assignedTicketExists = await Ticket.exists({ sprintId: sprint._id, documentId });
  if (assignedTicketExists) {
    throw new ServiceError(409, "Move or remove this sprint's tickets before deleting it");
  }

  await sprint.deleteOne();
  return { id: sprint._id };
};
