import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    content: { type: String, default: "" },
    // Ticket numbers are allocated atomically per document. This counter is
    // separate from MongoDB's _id, which remains the ticket's stable ID.
    nextTicketNumber: { type: Number, default: 0, min: 0 },
    workspaceId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'WorkSpace', 
        required: true 
    },
    createdBy: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: true
    }
}, { timestamps: true });

documentSchema.index({ workspaceId:  1, updatedAt: -1 });

export const Document = mongoose.model('Document', documentSchema);
