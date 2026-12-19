import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router-dom';
import { CalendarIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';

const COLUMNS = [
  { id: 'todo', title: 'To Do', accent: 'border-neutral-300' },
  { id: 'in_progress', title: 'In Progress', accent: 'border-primary-500' },
  { id: 'completed', title: 'Completed', accent: 'border-success-500' }
];

const priorityBadgeMap = {
  low: 'badge-low',
  medium: 'badge-medium',
  high: 'badge-high',
  urgent: 'badge-urgent'
};

function KanbanCard({ task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task._id,
    data: { status: task.status }
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.6 : 1
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="card p-4 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <Link
          to={`/tasks/${task._id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-sm font-semibold text-neutral-900 hover:text-primary-600 line-clamp-2"
        >
          {task.title}
        </Link>
        <span className={priorityBadgeMap[task.priority] || 'badge-secondary'}>
          {task.priority}
        </span>
      </div>
      <p className="text-xs text-neutral-600 line-clamp-2 mb-2">{task.description}</p>
      {Array.isArray(task.labels) && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {task.labels.slice(0, 3).map((lbl) => (
            <span key={lbl} className="badge-outline-secondary badge-sm">#{lbl}</span>
          ))}
        </div>
      )}
      {task.dueDate && (
        <p className="text-xs text-neutral-500 inline-flex items-center gap-1">
          <CalendarIcon className="w-3.5 h-3.5" aria-hidden="true" />
          {format(new Date(task.dueDate), 'MMM d')}
        </p>
      )}
    </article>
  );
}

function KanbanColumn({ column, tasks }) {
  const { isOver, setNodeRef } = useDroppable({ id: column.id });

  return (
    <section
      ref={setNodeRef}
      aria-label={column.title}
      className={`rounded-xl bg-neutral-100/80 border-t-4 ${column.accent} p-3 min-h-[320px] transition-colors ${
        isOver ? 'ring-2 ring-primary-500 bg-primary-50/40' : ''
      }`}
    >
      <header className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-sm font-semibold text-neutral-800">{column.title}</h3>
        <span className="badge-secondary badge-sm">{tasks.length}</span>
      </header>
      <div className="space-y-3">
        {tasks.length === 0 ? (
          <p className="text-xs text-neutral-400 text-center py-8 border border-dashed border-neutral-300 rounded-lg">
            Drop tasks here
          </p>
        ) : (
          tasks.map((task) => <KanbanCard key={task._id} task={task} />)
        )}
      </div>
    </section>
  );
}

export default function KanbanBoard({ tasks, onStatusChange }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const nextStatus = String(over.id);
    const currentStatus = active.data?.current?.status;
    if (nextStatus && nextStatus !== currentStatus && COLUMNS.some((c) => c.id === nextStatus)) {
      onStatusChange(taskId, nextStatus);
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasks.filter((t) => t.status === column.id)}
          />
        ))}
      </div>
    </DndContext>
  );
}
