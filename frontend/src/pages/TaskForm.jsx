import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createTask, updateTask, fetchTask, clearCurrentTask } from '../store/taskSlice';
import { fetchProjects } from '../store/projectSlice';
import { fetchMembers } from '../store/workspaceSlice';
import toast from 'react-hot-toast';
import LoadingSpinner from '../components/LoadingSpinner';

const statusOptions = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' }
];

const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' }
];

const emptyFormData = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: '',
  project: '',
  assignee: '',
  labelsText: '',
  reminderAt: ''
};

export default function TaskForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const {
    currentTask,
    currentTaskId,
    currentTaskError,
    mutationLoading,
    mutationError
  } = useAppSelector(state => state.tasks);
  const { activeWorkspaceId, members } = useAppSelector(state => state.workspaces);
  const { projects } = useAppSelector(state => state.projects);

  const [formData, setFormData] = useState(emptyFormData);
  const [errors, setErrors] = useState({});

  const isEditing = Boolean(id);
  const preselectedProject = searchParams.get('project') || '';
  const taskForCurrentId = currentTaskId === id ? currentTask : null;

  useEffect(() => {
    if (activeWorkspaceId) {
      dispatch(fetchProjects({ workspaceId: activeWorkspaceId }));
      dispatch(fetchMembers(activeWorkspaceId));
    }
  }, [dispatch, activeWorkspaceId]);

  useEffect(() => {
    setErrors({});
    dispatch(clearCurrentTask());
    if (isEditing) {
      dispatch(fetchTask(id));
    } else {
      setFormData({ ...emptyFormData, project: preselectedProject });
    }
    return () => {
      dispatch(clearCurrentTask());
    };
  }, [dispatch, id, isEditing, preselectedProject]);

  useEffect(() => {
    if (taskForCurrentId && isEditing) {
      setFormData({
        title: taskForCurrentId.title,
        description: taskForCurrentId.description,
        status: taskForCurrentId.status,
        priority: taskForCurrentId.priority,
        dueDate: taskForCurrentId.dueDate ? new Date(taskForCurrentId.dueDate).toISOString().split('T')[0] : '',
        project: taskForCurrentId.project || '',
        assignee: taskForCurrentId.assignee || '',
        labelsText: Array.isArray(taskForCurrentId.labels) ? taskForCurrentId.labels.join(', ') : '',
        reminderAt: taskForCurrentId.reminderAt ? new Date(taskForCurrentId.reminderAt).toISOString().slice(0, 16) : ''
      });
    }
  }, [taskForCurrentId, isEditing]);

  const validate = () => {
    const newErrors = {};
    if (!formData.title.trim()) newErrors.title = 'Title is required';
    else if (formData.title.length > 100) newErrors.title = 'Title cannot exceed 100 characters';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    else if (formData.description.length > 1000) newErrors.description = 'Description cannot exceed 1000 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const submitData = {
      title: formData.title,
      description: formData.description,
      status: formData.status,
      priority: formData.priority,
      dueDate: formData.dueDate || (isEditing && taskForCurrentId?.dueDate ? null : undefined)
    };
    if (!isEditing && activeWorkspaceId) {
      submitData.workspace = activeWorkspaceId;
    }
    if (formData.project) {
      submitData.project = formData.project;
    } else if (isEditing && taskForCurrentId?.project) {
      submitData.project = null;
    }
    if (formData.assignee) {
      submitData.assignee = formData.assignee;
    } else if (isEditing && taskForCurrentId?.assignee) {
      submitData.assignee = null;
    }
    if (formData.labelsText.trim()) {
      submitData.labels = formData.labelsText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10);
    } else if (isEditing && taskForCurrentId?.labels?.length) {
      submitData.labels = [];
    }
    if (formData.reminderAt) {
      submitData.reminderAt = new Date(formData.reminderAt).toISOString();
    } else if (isEditing && taskForCurrentId?.reminderAt) {
      submitData.reminderAt = null;
    }

    try {
      if (isEditing) {
        await dispatch(updateTask({ id, data: submitData })).unwrap();
        toast.success('Task updated successfully');
      } else {
        await dispatch(createTask(submitData)).unwrap();
        toast.success('Task created successfully');
      }
      navigate('/tasks');
    } catch (error) {
      toast.error(error?.message || 'Failed to save task');
    }
  };

  if (isEditing && !taskForCurrentId && !currentTaskError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (isEditing && currentTaskError) {
    return (
      <div className="error-state" role="alert">
        <h1 className="error-state-title">Unable to load this task</h1>
        <p className="error-state-description">{currentTaskError}</p>
        <div className="flex gap-3">
          <button type="button" className="btn-primary" onClick={() => dispatch(fetchTask(id))}>
            Try again
          </button>
          <button type="button" className="btn-secondary" onClick={() => navigate('/tasks')}>
            Back to tasks
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900">{isEditing ? 'Edit Task' : 'Create Task'}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {isEditing ? 'Update your task details' : 'Fill in the details to create a new task'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-6">
        <div className="form-group">
          <label htmlFor="title" className="label label-required">Title</label>
          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={100}
            value={formData.title}
            onChange={handleChange}
            className={`input ${errors.title ? 'input-error' : ''}`}
            aria-invalid={errors.title ? 'true' : 'false'}
            aria-describedby={errors.title ? 'title-error' : undefined}
            disabled={mutationLoading}
          />
          {errors.title && <p id="title-error" className="form-error" role="alert">{errors.title}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="description" className="label label-required">Description</label>
          <textarea
            id="description"
            name="description"
            required
            maxLength={1000}
            rows={4}
            value={formData.description}
            onChange={handleChange}
            className={`textarea ${errors.description ? 'input-error' : ''}`}
            aria-invalid={errors.description ? 'true' : 'false'}
            aria-describedby={errors.description ? 'description-error' : 'description-hint'}
            disabled={mutationLoading}
          />
          {errors.description && <p id="description-error" className="form-error" role="alert">{errors.description}</p>}
          <p id="description-hint" className="form-hint">{formData.description.length}/1000 characters</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="form-group">
            <label htmlFor="status" className="label">Status</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="select"
              disabled={mutationLoading}
            >
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="priority" className="label">Priority</label>
            <select
              id="priority"
              name="priority"
              value={formData.priority}
              onChange={handleChange}
              className="select"
              disabled={mutationLoading}
            >
              {priorityOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="dueDate" className="label">Due Date (Optional)</label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            value={formData.dueDate}
            onChange={handleChange}
            className="input"
            disabled={mutationLoading}
            min={isEditing ? undefined : new Date().toISOString().split('T')[0]}
          />
        </div>

        {projects.length > 0 && (
          <div className="form-group">
            <label htmlFor="project" className="label">Project (Optional)</label>
            <select
              id="project"
              name="project"
              value={formData.project}
              onChange={handleChange}
              className="select"
              disabled={mutationLoading}
            >
              <option value="">No project</option>
              {projects.map((proj) => (
                <option key={proj.id} value={proj.id}>{proj.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {members.length > 0 && (
            <div className="form-group">
              <label htmlFor="assignee" className="label">Assignee (Optional)</label>
              <select
                id="assignee"
                name="assignee"
                value={formData.assignee}
                onChange={handleChange}
                className="select"
                disabled={mutationLoading}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>{member.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="reminderAt" className="label">Reminder (Optional)</label>
            <input
              id="reminderAt"
              name="reminderAt"
              type="datetime-local"
              value={formData.reminderAt}
              onChange={handleChange}
              className="input"
              disabled={mutationLoading}
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="labelsText" className="label">Labels (Optional, comma-separated)</label>
          <input
            id="labelsText"
            name="labelsText"
            type="text"
            value={formData.labelsText}
            onChange={handleChange}
            placeholder="backend, bug, q1"
            className="input"
            disabled={mutationLoading}
          />
        </div>

        {mutationError && <p className="form-error" role="alert">{mutationError}</p>}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end space-y-3 sm:space-y-0 sm:space-x-4 pt-4 border-t border-neutral-200">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-secondary"
            disabled={mutationLoading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={mutationLoading}
          >
            {mutationLoading ? <LoadingSpinner size="sm" /> : (isEditing ? 'Update Task' : 'Create Task')}
          </button>
        </div>
      </form>
    </div>
  );
}