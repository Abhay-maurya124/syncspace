import {
  createTicket as createTicketService,
  deleteTicket as deleteTicketService,
  getTicket as getTicketService,
  listTickets as listTicketsService,
  updateTicket as updateTicketService,
} from "../services/ticket.service.js";
import { sendControllerError } from "../services/serviceError.js";

export const createTicket = async (req, res) => {
  try {
    const payload = req.params.sprintId
      ? { ...req.body, sprintId: req.params.sprintId }
      : req.body;
    const ticket = await createTicketService(req.params.documentId, req.user.id, payload);
    return res.status(201).json({ message: "Ticket created successfully", ticket });
  } catch (error) {
    return sendControllerError(res, error, "Error creating ticket");
  }
};

export const listTickets = async (req, res) => {
  try {
    const tickets = await listTicketsService(req.params.documentId, req.user.id, req.query);
    return res.status(200).json({ tickets });
  } catch (error) {
    return sendControllerError(res, error, "Error fetching tickets");
  }
};

export const getTicket = async (req, res) => {
  try {
    const ticket = await getTicketService(req.params.documentId, req.params.ticketId, req.user.id);
    return res.status(200).json({ ticket });
  } catch (error) {
    return sendControllerError(res, error, "Error fetching ticket");
  }
};

export const updateTicket = async (req, res) => {
  try {
    const ticket = await updateTicketService(
      req.params.documentId,
      req.params.ticketId,
      req.user.id,
      req.body,
    );
    return res.status(200).json({ message: "Ticket updated successfully", ticket });
  } catch (error) {
    return sendControllerError(res, error, "Error updating ticket");
  }
};

export const deleteTicket = async (req, res) => {
  try {
    const result = await deleteTicketService(req.params.documentId, req.params.ticketId, req.user.id);
    return res.status(200).json({ message: "Ticket deleted successfully", ...result });
  } catch (error) {
    return sendControllerError(res, error, "Error deleting ticket");
  }
};
