import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../hooks/redux';
import { createTask } from '../store/taskSlice';
import api from '../services/api';
import toast from 'react-hot-toast';
import { CheckCircleIcon, LightBulbIcon, SparklesIcon } from '@heroicons/react/24/outline';
import PageHeader from '../components/ui/PageHeader';
import { PriorityBadge } from '../components/ui/Badges';
import LoadingSpinner from '../components/LoadingSpinner';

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
  const [priorityResult, setPriorityResult] = useState(null);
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

  const handleSuggestPriority = async () => {
    if (!taskTitle.trim()) return;
    setBusy(true);
    try {
      const res = await api.post('/ai/suggest-priority-deadline', {
        title: taskTitle.trim(),
        description: generatedDesc || taskContext.trim()
      });
      setPriorityResult(res.data.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Unable to suggest priority');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCreateTask = async () => {
    if (!taskTitle.trim() || !generatedDesc.trim()) return;
    setBusy(true);
    try {
      const payload = {
        title: taskTitle.trim(),
        description: generatedDesc.trim(),
        ...(priorityResult?.priority ? { priority: priorityResult.priority } : {}),
        ...(priorityResult?.suggestedDueDate ? { dueDate: priorityResult.suggestedDueDate } : {})
      };
      if (activeWorkspaceId) payload.workspace = activeWorkspaceId;
      await dispatch(createTask(payload)).unwrap();
      toast.success('Task created from AI suggestion');
      setTaskTitle('');
      setTaskContext('');
      setGeneratedDesc('');
      setPriorityResult(null);
    } catch (err) {
      toast.error(err?.message || 'Failed to save task');
    } finally {
      setBusy(false);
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
      <PageHeader
        title="AI Assistant"
        subtitle="All AI-generated drafts require your explicit confirmation before anything is saved."
        actions={(
          <span className={status.configured ? 'badge-success badge-lg' : 'badge-warning badge-lg'}>
            {status.configured
              ? `Provider: ${status.provider} (${status.model})`
              : 'External AI not configured (set AI_PROVIDER & AI_API_KEY)'}
          </span>
        )}
      />

      {insights && (
        <section className="card p-6 space-y-4 border-l-4 border-l-primary-500" aria-label="Productivity insights">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <LightBulbIcon className="w-5 h-5 text-primary-600" aria-hidden="true" />
              Productivity Insights
            </h2>
            <span className="badge-primary badge-lg tabular-nums">{insights.completionRate}% complete</span>
          </div>
          <ul className="space-y-2">
            {(insights.insights || []).map((line) => (
              <li key={line} className="flex items-start gap-2.5 text-sm text-neutral-700">
                <CheckCircleIcon className="w-4 h-4 text-primary-500 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card p-6 space-y-4" aria-label="Task description generator">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-violet-50 text-violet-600">
              <SparklesIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900">Generate Task Description</h2>
              <p className="text-xs text-neutral-500">Draft a clear spec and optional priority estimate.</p>
            </div>
          </div>

          <form onSubmit={handleGenerateDescription} className="space-y-3.5">
            <div className="form-group">
              <label htmlFor="ai-task-title" className="label label-required">Task Title</label>
              <input
                id="ai-task-title"
                className="input"
                placeholder="e.g. Implement webhook retry backoff"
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
                placeholder="Add technical constraints, audience, or acceptance goals..."
                value={taskContext}
                onChange={(e) => setTaskContext(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary btn-sm" disabled={busy || !status.configured}>
                {busy ? <LoadingSpinner size="sm" /> : 'Generate Suggestion'}
              </button>
              <button type="button" className="btn-outline btn-sm" onClick={handleSuggestPriority} disabled={busy || !status.configured || !taskTitle.trim()}>
                Suggest Priority
              </button>
            </div>
          </form>

          {priorityResult && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-neutral-600">Suggested:</span>
                <PriorityBadge priority={priorityResult.priority} size="sm" />
                {priorityResult.suggestedDueDate && (
                  <span className="text-neutral-600">Due {priorityResult.suggestedDueDate}</span>
                )}
              </div>
              {priorityResult.reason && <p className="text-neutral-500 w-full">{priorityResult.reason}</p>}
            </div>
          )}

          {generatedDesc && (
            <div className="rounded-xl border border-primary-200 bg-primary-50/50 p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">Draft preview (unsaved)</p>
              <p className="text-sm text-neutral-800 whitespace-pre-wrap leading-relaxed">{generatedDesc}</p>
              <div className="flex items-center gap-2">
                <button type="button" className="btn-primary btn-sm" onClick={handleConfirmCreateTask} disabled={busy}>
                  Confirm &amp; Create Task
                </button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setGeneratedDesc('')}>
                  Discard
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="card p-6 space-y-4" aria-label="Project breakdown">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <SparklesIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900">Break Down Project into Tasks</h2>
              <p className="text-xs text-neutral-500">Turn a high-level goal into reviewable action items.</p>
            </div>
          </div>

          <form onSubmit={handleBreakdown} className="space-y-3.5">
            <div className="form-group">
              <label htmlFor="ai-project-name" className="label label-required">Project Name</label>
              <input
                id="ai-project-name"
                className="input"
                placeholder="e.g. Customer Onboarding Portal"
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
                placeholder="Describe what success looks like..."
                value={projectGoal}
                onChange={(e) => setProjectGoal(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-primary btn-sm" disabled={busy || !status.configured}>
              {busy ? <LoadingSpinner size="sm" /> : 'Suggest Tasks'}
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="space-y-2.5 pt-2">
              {suggestions.map((item, idx) => (
                <label key={`${item.title}-${idx}`} className="flex items-start gap-2.5 text-sm border border-neutral-200 rounded-xl p-3.5 cursor-pointer hover:bg-neutral-50 transition-colors">
                  <input
                    type="checkbox"
                    className="checkbox mt-0.5"
                    checked={Boolean(selected[idx])}
                    onChange={() => setSelected((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-neutral-900">{item.title}</p>
                      <PriorityBadge priority={item.priority} size="sm" />
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed">{item.description}</p>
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
