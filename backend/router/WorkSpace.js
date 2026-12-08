
import express from "express";
import { createworkspace, addMember, removeMember, getAllWorkspaces, getWorkspaceById } from "../controller/WorkSpacecontroller.js";
import {authenticateToken} from "../middleware/authMiddleware.js";
export const workspaceRouter = express.Router();

workspaceRouter.post('/createworkspace',authenticateToken, createworkspace);
workspaceRouter.post('/addmember/:workspaceId',authenticateToken, addMember);
workspaceRouter.delete('/:workspaceId/members/:memberId', authenticateToken, removeMember);
workspaceRouter.get('/getAllWorkspaces', authenticateToken, getAllWorkspaces);
workspaceRouter.get('/:workspaceId', authenticateToken, getWorkspaceById);