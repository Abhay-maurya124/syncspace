import express from "express";
import {
  deleteTicket,
  getTicket,
  listTickets,
  updateTicket,
} from "../controller/TicketController.js";
import { authenticateToken } from "../middleware/Authmiddleware.js";

export const ticketRouter = express.Router({ mergeParams: true });

ticketRouter.use(authenticateToken);
ticketRouter.route("/").get(listTickets);
ticketRouter.route("/:ticketId").get(getTicket).patch(updateTicket).delete(deleteTicket);
