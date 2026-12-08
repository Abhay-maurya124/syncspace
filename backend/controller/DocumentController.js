import { Document } from "../models/DocumentModel.js";
import { WorkSpace } from "../models/WorkSpacemodel.js";
import { Sprint } from "../models/Sprintmodel.js";
import { Ticket } from "../models/TicketModel.js";
import { getDocumentAccess } from "../services/documentAccess.service.js";
import { requirePayloadObject, sendControllerError, ServiceError } from "../services/serviceError.js";
export const createDocument = async (req, res) => {
    try {
        requirePayloadObject(req.body);
        const { workspaceId } = req.params;
        const { title, content } = req.body;

        if (!title) {
            return res.status(400).json({ message: "Document title is required" });
        }

        const workspace = await WorkSpace.findById(workspaceId);
        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" });
        }

        const member = workspace.members.find(
            (m) => m.userId.toString() === req.user.id.toString()
        );
        if (!member) throw new ServiceError(403, "You are not a member of this workspace");
        if (!["Admin", "Editor"].includes(member.role)) {
            throw new ServiceError(403, "Your workspace role cannot create documents");
        }

        const newDocument = new Document({
            title,
            content: content || "",
            workspaceId,
            createdBy: req.user.id
        });

        await newDocument.save();
        return res.status(201).json({ message: "Document created successfully", document: newDocument });

    } catch (error) {
        return sendControllerError(res, error, "Error creating document");
    }
};
export const getWorkspaceDocuments = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        const workspace = await WorkSpace.findById(workspaceId);
        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" });
        }

        const isMember = workspace.members.some(
            (m) => m.userId.toString() === req.user.id.toString()
        );
        if (!isMember) {
            return res.status(403).json({ message: "Forbidden: You are not a member of this workspace" });
        }

        const documents = await Document.find({ workspaceId }).populate('createdBy', 'name email');
        return res.status(200).json({ documents });

    } catch (error) {
        return sendControllerError(res, error, "Error fetching documents");
    }
};
export const updateDocument = async (req, res) => {
    try {
        requirePayloadObject(req.body);
        const { documentId } = req.params;
        const { title, content } = req.body;
        const { document } = await getDocumentAccess(documentId, req.user.id, { write: true });

        if (title !== undefined) document.title = title;
        if (content !== undefined) document.content = content;

        await document.save();
        return res.status(200).json({ message: "Document updated successfully", document });
    } catch (error) {
        return sendControllerError(res, error, "Error updating document");
    }
};
export const deleteDocument = async (req, res) => {
    try {
        const { documentId } = req.params;
        const { document } = await getDocumentAccess(documentId, req.user.id, { write: true });

        // Remove document-scoped work before deleting the parent document.
        await Ticket.deleteMany({ documentId: document._id });
        await Sprint.deleteMany({ documentId: document._id });
        await document.deleteOne();
        return res.status(200).json({ message: "Document deleted successfully" });
    } catch (error) {
        return sendControllerError(res, error, "Error deleting document");
    }
};
