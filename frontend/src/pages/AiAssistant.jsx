import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createTask } from '../store/taskSlice';
import api from '../services/api';
import toast from 'react-hot-toast';
import { SparklesIcon } from '@heroicons/react/24/outline';

export default function AiAssistant() {
  const dispatch = useAppDispatch();
  const { activeWorkspaceId } = useAppSelector((state) => state.workspaces);

  const [status, setStatus] = useState({ configured: false, provider: null, model: null });
  const [insights, setInsights] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskContext, setTaskContext] = useState('');
  const [generatedDesc, setGeneratedDesc] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectGoal, setProjectGoal] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [selected, setSelected] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/ai/status').then((r) => setStatus(r.data.data)).catch(() => {});
    const params = activeWorkspaceId ? { workspace: activeWorkspaceId } : undefined;
    api.get('/ai/productivity-insights', { params })
      .then((r) => setInsights(r.data.data))
      .catch(() => {});
  }, [activeWorkspaceId]);

  const handleGenerateDescription = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setBusy(true);
    try {
      const res = await api.post('/ai/generate-description', {
        title: taskTitle.trim(),
        context: taskContext.trim()
      });
      setGeneratedDesc(res.data.data.description);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to generate description');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCreateTask = async () => {
    if (!taskTitle.trim() || !generatedDesc.trim()) return;
    try {
      const payload = { title: taskTitle.trim(), description: generatedDesc.trim() };
      if (activeWorkspaceId) payload.workspace = activeWorkspaceId;
      await dispatch(createTask(payload)).unwrap();
      toast.success('Task created from AI suggestion');
      setTaskTitle('');
      setTaskContext('');
      setGeneratedDesc('');
    } catch (err) {
      toast.error(err?.message || 'Failed to save task');
    }
  };

  const handleBreakdown = async (e) => {
    e.preventDefault();
    if (!projectName.trim() || !projectGoal.trim()) return;
    setBusy(true);
    try {
      const res = await api.post('/ai/breakdown-project', {
        projectName: projectName.trim(),
        goal: projectGoal.trim()
      });
      const list = res.data.data.suggestions || [];
      setSuggestions(list);
      setSelected(Object.fromEntries(list.map((_, i) => [i, true])));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to break down project');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSelected = async () => {
    const chosen = suggestions.filter((_, i) => selected[i]);
    if (chosen.length === 0) return;
    setBusy(true);
    try {
      for (const item of chosen) {
        const payload = { ...item };
        if (activeWorkspaceId) payload.workspace = activeWorkspaceId;
        await dispatch(createTask(payload)).unwrap();
      }
      toast.success(`Saved ${chosen.length} task(s)`);
      setSuggestions([]);
      setSelected({});
    } catch (err) {
      toast.error(err?.message || 'Failed saving suggested tasks');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 flex items-center gap-2">
            <SparklesIcon className="w-6 h-6 text-primary-600" />
            AI Assistant
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            All AI suggestions require your confirmation before anything is saved.
          </p>
        </div>
        <span className={status.configured ? 'badge-success' : 'badge-warning'}>
          {status.configured
            ? `Provider: ${status.provider} (${status.model})`
            : 'External AI not configured (set AI_PROVIDER & AI_API_KEY)'}
        </span>
      </header>

      {insights && (
        <section className="card p-5 space-y-3" aria-label="Productivity insights">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-neutral-900">Productivity Insights</h2>
            <span className="badge-primary">{insights.completionRate}% complete</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-sm text-neutral-700">
            {(insights.insights || []).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card p-5 space-y-4" aria-label="Task description generator">
          <h2 className="text-lg font-semibold text-neutral-900">Generate Task Description</h2>
          <form onSubmit={handleGenerateDescription} className="space-y-3">
            <div className="form-group">
              <label htmlFor="ai-task-title" className="label label-required">Task Title</label>
              <input
                id="ai-task-title"
                className="input"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="ai-task-context" className="label">Context (Optional)</label>
              <textarea
                id="ai-task-context"
                className="textarea"
                rows={2}
                value={taskContext}
                onChange={(e) => setTaskContext(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary" disabled={busy || !status.configured}>
              Generate Suggestion
            </button>
          </form>
          {generatedDesc && (
            <div className="rounded-lg border border-primary-200 bg-primary-50/50 p-4 space-y-3">
              <p className="text-sm text-neutral-800 whitespace-pre-wrap">{generatedDesc}</p>
              <button type="button" className="btn-primary btn-sm" onClick={handleConfirmCreateTask}>
                Confirm &amp; Create Task
              </button>
            </div>
          )}
        </section>

        <section className="card p-5 space-y-4" aria-label="Project breakdown">
          <h2 className="text-lg font-semibold text-neutral-900">Break Down Project into Tasks</h2>
          <form onSubmit={handleBreakdown} className="space-y-3">
            <div className="form-group">
              <label htmlFor="ai-project-name" className="label label-required">Project Name</label>
              <input
                id="ai-project-name"
                className="input"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="ai-project-goal" className="label label-required">Goal</label>
              <textarea
                id="ai-project-goal"
                className="textarea"
                rows={2}
                value={projectGoal}
                onChange={(e) => setProjectGoal(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-primary" disabled={busy || !status.configured}>
              Suggest Tasks
            </button>
          </form>
          {suggestions.length > 0 && (
            <div className="space-y-3">
              {suggestions.map((item, idx) => (
                <label key={`${item.title}-${idx}`} className="flex items-start gap-2 text-sm border rounded-lg p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="checkbox mt-0.5"
                    checked={Boolean(selected[idx])}
                    onChange={() => setSelected((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  />
                  <div>
                    <p className="font-medium text-neutral-900">{item.title} <span className="badge-secondary badge-sm ml-1">{item.priority}</span></p>
                    <p className="text-xs text-neutral-600">{item.description}</p>
                  </div>
                </label>
              ))}
              <button type="button" className="btn-primary btn-sm" onClick={handleSaveSelected} disabled={busy}>
                Confirm &amp; Save Selected
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
