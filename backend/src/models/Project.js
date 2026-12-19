import mongoose from 'mongoose';

export const PROJECT_STATUSES = Object.freeze([
  'planning',
  'active',
  'on_hold',
  'completed',
  'archived'
]);

const projectSchema = new mongoose.Schema({
  workspace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workspace',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Please add a project name'],
    trim: true,
    maxlength: [100, 'Project name cannot exceed 100 characters']
  },
  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  status: {
    type: String,
    enum: PROJECT_STATUSES,
    default: 'active'
  },
  deadline: {
    type: Date,
    default: null
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isArchived: {
    type: Boolean,
    default: false
  },
  archivedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

projectSchema.index({ workspace: 1, isArchived: 1, createdAt: -1 });
projectSchema.index({ workspace: 1, status: 1 });

export default mongoose.model('Project', projectSchema);
