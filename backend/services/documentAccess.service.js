import { Document } from "../models/DocumentModel.js";
import { WorkSpace } from "../models/WorkSpacemodel.js";
import { requireObjectId, ServiceError } from "./serviceError.js";

export const getDocumentAccess = async (documentId, userId, { write = false } = {}) => {
  requireObjectId(documentId, "Document ID");
  const document = await Document.findById(documentId);
  if (!document) throw new ServiceError(404, "Document not found");

  const workspace = await WorkSpace.findById(document.workspaceId);
  if (!workspace) throw new ServiceError(404, "Workspace not found");

  const member = workspace.members.find(
    (entry) => entry.userId.toString() === userId.toString(),
  );
  if (!member) throw new ServiceError(403, "You are not a member of this workspace");

  if (write && !["Admin", "Editor"].includes(member.role)) {
    throw new ServiceError(403, "Your workspace role cannot modify this document");
  }

  return { document, workspace, member };
};

export const assertWorkspaceMember = (workspace, userId, message = "Assignee must be a workspace member") => {
  const isMember = workspace.members.some(
    (entry) => entry.userId.toString() === userId.toString(),
  );
  if (!isMember) throw new ServiceError(400, message);
};
