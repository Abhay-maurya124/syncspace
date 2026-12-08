import { Document } from "../models/DocumentModel.js";
import { Sprint } from "../models/Sprintmodel.js";
import { Ticket } from "../models/TicketModel.js";
import { assertWorkspaceMember, getDocumentAccess } from "./documentAccess.service.js";
import { requireObjectId, requirePayloadObject, ServiceError } from "./serviceError.js";

const statuses = ["backlog", "todo", "in_progress", "in_review", "done"];
const priorities = ["low", "medium", "high", "urgent"];

const textValue = (value, label, { required = false, maxLength = 20000 } = {}) => {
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

const parseDueDate = (value) => {
  if (value === null || value === "") return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ServiceError(400, "Due date is invalid");
  return date;
};

const validateLabels = (labels) => {
  if (!Array.isArray(labels) || labels.length > 20) {
    throw new ServiceError(400, "Labels must be an array containing at most 20 items");
  }
  return labels.map((label) => textValue(label, "Label", { required: true, maxLength: 40 }));
};

const validateAssignment = (workspace, assigneeId) => {
  if (assigneeId === null || assigneeId === "") return null;
  requireObjectId(assigneeId, "Assignee ID");
  assertWorkspaceMember(workspace, assigneeId);
  return assigneeId;
};

const validateSprint = async (documentId, sprintId) => {
  if (sprintId === null || sprintId === undefined || sprintId === "") {
    throw new ServiceError(400, "A ticket must belong to a sprint");
  }
  requireObjectId(sprintId, "Sprint ID");
  const sprint = await Sprint.findOne({ _id: sprintId, documentId });
  if (!sprint) throw new ServiceError(400, "Sprint must belong to this document");
  if (sprint.status === "completed") {
    throw new ServiceError(400, "Tickets cannot be added to a completed sprint");
  }
  return sprint._id;
};

export const createTicket = async (documentId, userId, payload = {}) => {
  requirePayloadObject(payload);
  const { document, workspace } = await getDocumentAccess(documentId, userId, { write: true });
  const title = textValue(payload.title, "Ticket title", { required: true, maxLength: 200 });
  const description = textValue(payload.description, "Ticket description");
  const status = payload.status ?? "todo";
  const priority = payload.priority ?? "medium";
  if (!statuses.includes(status)) throw new ServiceError(400, "Ticket status is invalid");
  if (!priorities.includes(priority)) throw new ServiceError(400, "Ticket priority is invalid");

  const assigneeId = Object.hasOwn(payload, "assigneeId")
    ? validateAssignment(workspace, payload.assigneeId)
    : null;
  const sprintId = await validateSprint(document._id, payload.sprintId);
  const labels = Object.hasOwn(payload, "labels") ? validateLabels(payload.labels) : [];
  const dueDate = Object.hasOwn(payload, "dueDate") ? parseDueDate(payload.dueDate) : null;
  const position = payload.position ?? 0;
  if (!Number.isFinite(position) || position < 0) {
    throw new ServiceError(400, "Position must be a non-negative number");
  }

  // Atomic per-document counter prevents duplicate visible ticket numbers when
  // two users create tickets at nearly the same time.
  const numberedDocument = await Document.findByIdAndUpdate(
    document._id,
    { $inc: { nextTicketNumber: 1 } },
    { new: true },
  );
  if (!numberedDocument) throw new ServiceError(404, "Document not found");

  return Ticket.create({
    ticketNumber: numberedDocument.nextTicketNumber,
    title,
    description,
    documentId: document._id,
    workspaceId: workspace._id,
    sprintId,
    assigneeId,
    createdBy: userId,
    status,
    priority,
    dueDate,
    labels,
    position,
  });
};

export const listTickets = async (documentId, userId, filters = {}) => {
  await getDocumentAccess(documentId, userId);
  const query = { documentId };

  if (filters.status) {
    if (!statuses.includes(filters.status)) throw new ServiceError(400, "Ticket status filter is invalid");
    query.status = filters.status;
  }
  if (filters.sprintId === "unassigned") {
    query.sprintId = null;
  } else if (filters.sprintId) {
    requireObjectId(filters.sprintId, "Sprint ID");
    const sprintExists = await Sprint.exists({ _id: filters.sprintId, documentId });
    if (!sprintExists) throw new ServiceError(404, "Sprint not found in this document");
    query.sprintId = filters.sprintId;
  }
  if (filters.assigneeId) {
    requireObjectId(filters.assigneeId, "Assignee ID");
    query.assigneeId = filters.assigneeId;
  }

  const parsedLimit = Number.parseInt(filters.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;
  const parsedSkip = Number.parseInt(filters.skip, 10);
  const skip = Number.isFinite(parsedSkip) ? Math.max(parsedSkip, 0) : 0;

  return Ticket.find(query)
    .populate("assigneeId", "name email")
    .populate("createdBy", "name email")
    .sort({ position: 1, ticketNumber: 1 })
    .skip(skip)
    .limit(limit);
};

export const getTicket = async (documentId, ticketId, userId) => {
  await getDocumentAccess(documentId, userId);
  requireObjectId(ticketId, "Ticket ID");
  const ticket = await Ticket.findOne({ _id: ticketId, documentId })
    .populate("assigneeId", "name email")
    .populate("createdBy", "name email");
  if (!ticket) throw new ServiceError(404, "Ticket not found in this document");
  return ticket;
};

export const updateTicket = async (documentId, ticketId, userId, payload = {}) => {
  requirePayloadObject(payload);
  const { workspace } = await getDocumentAccess(documentId, userId, { write: true });
  requireObjectId(ticketId, "Ticket ID");
  const ticket = await Ticket.findOne({ _id: ticketId, documentId });
  if (!ticket) throw new ServiceError(404, "Ticket not found in this document");

  let changed = false;
  if (Object.hasOwn(payload, "title")) {
    ticket.title = textValue(payload.title, "Ticket title", { required: true, maxLength: 200 });
    changed = true;
  }
  if (Object.hasOwn(payload, "description")) {
    ticket.description = textValue(payload.description, "Ticket description");
    changed = true;
  }
  if (Object.hasOwn(payload, "status")) {
    if (!statuses.includes(payload.status)) throw new ServiceError(400, "Ticket status is invalid");
    ticket.status = payload.status;
    changed = true;
  }
  if (Object.hasOwn(payload, "priority")) {
    if (!priorities.includes(payload.priority)) throw new ServiceError(400, "Ticket priority is invalid");
    ticket.priority = payload.priority;
    changed = true;
  }
  if (Object.hasOwn(payload, "assigneeId")) {
    ticket.assigneeId = validateAssignment(workspace, payload.assigneeId);
    changed = true;
  }
  if (Object.hasOwn(payload, "sprintId")) {
    ticket.sprintId = await validateSprint(documentId, payload.sprintId);
    changed = true;
  }
  if (Object.hasOwn(payload, "dueDate")) {
    ticket.dueDate = parseDueDate(payload.dueDate);
    changed = true;
  }
  if (Object.hasOwn(payload, "labels")) {
    ticket.labels = validateLabels(payload.labels);
    changed = true;
  }
  if (Object.hasOwn(payload, "position")) {
    if (!Number.isFinite(payload.position) || payload.position < 0) {
      throw new ServiceError(400, "Position must be a non-negative number");
    }
    ticket.position = payload.position;
    changed = true;
  }
  if (!changed) throw new ServiceError(400, "Provide at least one ticket field to update");

  await ticket.save();
  return ticket.populate([
    { path: "assigneeId", select: "name email" },
    { path: "createdBy", select: "name email" },
  ]);
};

export const deleteTicket = async (documentId, ticketId, userId) => {
  await getDocumentAccess(documentId, userId, { write: true });
  requireObjectId(ticketId, "Ticket ID");
  const ticket = await Ticket.findOneAndDelete({ _id: ticketId, documentId });
  if (!ticket) throw new ServiceError(404, "Ticket not found in this document");
  return { id: ticket._id, ticketNumber: ticket.ticketNumber };
};
