import {
  createSprint as createSprintService,
  deleteSprint as deleteSprintService,
  getSprint as getSprintService,
  listSprints as listSprintsService,
  updateSprint as updateSprintService,
} from "../services/sprint.service.js";
import { sendControllerError } from "../services/serviceError.js";

export const createSprint = async (req, res) => {
  try {
    const sprint = await createSprintService(req.params.documentId, req.user.id, req.body);
    return res.status(201).json({ message: "Sprint created successfully", sprint });
  } catch (error) {
    return sendControllerError(res, error, "Error creating sprint");
  }
};

export const listSprints = async (req, res) => {
  try {
    const sprints = await listSprintsService(req.params.documentId, req.user.id);
    return res.status(200).json({ sprints });
  } catch (error) {
    return sendControllerError(res, error, "Error fetching sprints");
  }
};

export const getSprint = async (req, res) => {
  try {
    const sprint = await getSprintService(req.params.documentId, req.params.sprintId, req.user.id);
    return res.status(200).json({ sprint });
  } catch (error) {
    return sendControllerError(res, error, "Error fetching sprint");
  }
};

export const updateSprint = async (req, res) => {
  try {
    const sprint = await updateSprintService(
      req.params.documentId,
      req.params.sprintId,
      req.user.id,
      req.body,
    );
    return res.status(200).json({ message: "Sprint updated successfully", sprint });
  } catch (error) {
    return sendControllerError(res, error, "Error updating sprint");
  }
};

export const deleteSprint = async (req, res) => {
  try {
    const result = await deleteSprintService(req.params.documentId, req.params.sprintId, req.user.id);
    return res.status(200).json({ message: "Sprint deleted successfully", ...result });
  } catch (error) {
    return sendControllerError(res, error, "Error deleting sprint");
  }
};
