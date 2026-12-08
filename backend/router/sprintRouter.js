import express from "express";
import {
  createSprint,
  deleteSprint,
  getSprint,
  listSprints,
  updateSprint,
} from "../controller/Sprintcontroller.js";
import { createTicket } from "../controller/TicketController.js";
import { authenticateToken } from "../middleware/Authmiddleware.js";

export const sprintRouter = express.Router({ mergeParams: true });

sprintRouter.use(authenticateToken);
sprintRouter.route("/").get(listSprints).post(createSprint);
sprintRouter.post("/:sprintId/tickets", createTicket);
sprintRouter.route("/:sprintId").get(getSprint).patch(updateSprint).delete(deleteSprint);
