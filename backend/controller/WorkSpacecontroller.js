import { WorkSpace } from "../models/WorkSpacemodel.js"
import { User } from "../models/User.js";

export const createworkspace = async (req, res) => {
    try {
        const { workspacename } = req.body;
        if (!workspacename) {
            return res.status(400).json({ message: "Workspace name is required" });
        }

        const newWorkspace = new WorkSpace({
            workspacename,
            workspaceownerId: req.user.id,
            members: [
                {
                    userId: req.user.id,
                    role: 'Admin'
                }
            ]
        });

        await newWorkspace.save();
        return res.status(201).json({ message: "Workspace created successfully", workspace: newWorkspace });

    } catch (error) {
        return res.status(500).json({ message: "Error creating workspace", error: error.message });
    }
};
export const addMember = async (req, res) => {
    try {
        const { workspaceId } = req.params;
        const { email, role } = req.body;

        if (!email) {
            return res.status(400).json({ message: "Email is required" });
        }

        const targetUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (!targetUser) {
            return res.status(404).json({ message: "User account not found" });
        }

        const workspace = await WorkSpace.findById(workspaceId);
        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" });
        }

        const requesterId = req.user.id.toString();
        const requester = workspace.members.find(
            (member) => member.userId.toString() === requesterId
        );
        const isOwner = workspace.workspaceownerId.toString() === requesterId;
        if (!requester || (!isOwner && requester.role !== "Admin")) {
            return res.status(403).json({ message: "Only workspace admins can add members" });
        }

        const memberRole = role || "Editor";
        if (!["Admin", "Editor", "Viewer"].includes(memberRole)) {
            return res.status(400).json({ message: "Member role is invalid" });
        }

        const isAlreadyMember = workspace.members.some(
            (m) => m.userId.toString() === targetUser._id.toString()
        );
        if (isAlreadyMember) {
            return res.status(400).json({ message: "User is already a member of this workspace" });
        }
        workspace.members.push({
            userId: targetUser._id,
            role: memberRole
        });

        await workspace.save();

        return res.status(200).json({
            message: "Member added successfully",
            members: workspace.members
        });

    } catch (error) {
        return res.status(500).json({ message: "Error adding member", error: error.message });
    }
};

export const removeMember = async (req, res) => {
    try {
        const { workspaceId, memberId } = req.params;
        if (!/^[a-f\d]{24}$/i.test(memberId)) {
            return res.status(400).json({ message: "Member ID is invalid" });
        }

        const workspace = await WorkSpace.findById(workspaceId);
        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" });
        }

        const requesterId = req.user.id.toString();
        const requester = workspace.members.find(
            (member) => member.userId.toString() === requesterId
        );
        const isOwner = workspace.workspaceownerId.toString() === requesterId;
        if (!requester || (!isOwner && requester.role !== "Admin")) {
            return res.status(403).json({ message: "Only workspace admins can remove members" });
        }

        if (memberId === workspace.workspaceownerId.toString()) {
            return res.status(400).json({ message: "The workspace owner cannot be removed" });
        }
        if (memberId === requesterId) {
            return res.status(400).json({ message: "You cannot remove yourself from the workspace" });
        }

        const memberIndex = workspace.members.findIndex(
            (member) => member.userId.toString() === memberId
        );
        if (memberIndex === -1) {
            return res.status(404).json({ message: "Member not found in this workspace" });
        }

        workspace.members.splice(memberIndex, 1);
        await workspace.save();
        await workspace.populate("members.userId", "name email");

        return res.status(200).json({
            message: "Member removed successfully",
            members: workspace.members
        });
    } catch (error) {
        return res.status(500).json({ message: "Error removing member", error: error.message });
    }
};

export const getAllWorkspaces = async (req, res) => {
    try {
        const workspaces = await WorkSpace.find({
            "members.userId": req.user.id
        });
        return res.status(200).json({ workspaces });
    } catch (error) {
        return res.status(500).json({ message: "Error fetching workspaces", error: error.message });
    }
};
export const getWorkspaceById = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        const workspace = await WorkSpace.findById(workspaceId)
            .populate('workspaceownerId', 'name email')
            .populate('members.userId', 'name email');

        if (!workspace) {
            return res.status(404).json({ message: "Workspace not found" });
        }

        const isMember = workspace.members.some(
            (m) => m.userId._id.toString() === req.user.id.toString()
        );

        if (!isMember) {
            return res.status(403).json({ message: "Forbidden: You are not a member of this workspace" });
        }

        return res.status(200).json({ workspace });
    } catch (error) {
        return res.status(500).json({ message: "Error fetching workspace details", error: error.message });
    }
};