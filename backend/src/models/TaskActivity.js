import mongoose from 'mongoose';

const taskActivitySchema = new mongoose.Schema({
  task: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    required: true
  },
  workspace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    default: null
  },
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'created',
      'updated',
      'status_changed',
      'priority_changed',
      'assigned',
      'comment_added',
      'comment_deleted',
      'attachment_added',
      'attachment_deleted',
      'dependency_updated'
    ]
  },
  details: {
    type: String,
    default: '',
    maxlength: 500
  }
}, { timestamps: true });

taskActivitySchema.index({ task: 1, createdAt: -1 });

export default mongoose.model('TaskActivity', taskActivitySchema);
