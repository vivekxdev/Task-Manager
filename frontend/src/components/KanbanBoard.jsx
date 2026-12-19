import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router-dom';
import { CalendarIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { PriorityBadge } from './ui/Badges';

const COLUMNS = [
  { id: 'todo', title: 'To Do', dot: 'bg-neutral-400', accent: 'border-t-neutral-400' },
  { id: 'in_progress', title: 'In Progress', dot: 'bg-primary-500', accent: 'border-t-primary-500' },
  { id: 'completed', title: 'Completed', dot: 'bg-success-500', accent: 'border-t-success-500' }
];

function KanbanCard({ task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task._id,
    data: { status: task.status }
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.65 : 1,
    zIndex: isDragging ? 20 : undefined
  };

  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'completed';

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`card p-4 cursor-grab active:cursor-grabbing hover:border-neutral-300 hover:shadow-md transition-all ${
        isDragging ? 'ring-2 ring-primary-400 shadow-lg' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <Link
          to={`/tasks/${task._id}`}
          onClick={(e) => e.stopPropagation()}
          className="text-sm font-semibold text-neutral-900 hover:text-primary-600 line-clamp-2 leading-snug"
        >
          {task.title}
        </Link>
        <PriorityBadge priority={task.priority} size="sm" />
      </div>
      <p className="text-xs text-neutral-500 line-clamp-2 mb-3">{task.description}</p>
      {Array.isArray(task.labels) && task.labels.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2.5">
          {task.labels.slice(0, 3).map((lbl) => (
            <span key={lbl} className="badge-outline-secondary badge-sm">#{lbl}</span>
          ))}
        </div>
      )}
      {task.dueDate && (
        <p className={`text-xs inline-flex items-center gap-1 ${isOverdue ? 'text-danger-600 font-semibold' : 'text-neutral-500'}`}>
          <CalendarIcon className={`w-3.5 h-3.5 ${isOverdue ? 'text-danger-500' : 'text-neutral-400'}`} aria-hidden="true" />
          {format(new Date(task.dueDate), 'MMM d')}
          {isOverdue && ' (Overdue)'}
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
      className={`rounded-xl bg-neutral-100/70 border border-neutral-200/70 border-t-[3px] ${column.accent} p-3 min-h-[360px] transition-all ${
        isOver ? 'ring-2 ring-primary-500 bg-primary-50/40' : ''
      }`}
    >
      <header className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${column.dot}`} aria-hidden="true" />
          <h3 className="text-sm font-semibold text-neutral-800">{column.title}</h3>
        </div>
        <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-white text-neutral-600 border border-neutral-200 text-xs font-semibold tabular-nums">
          {tasks.length}
        </span>
      </header>
      <div className="space-y-3">
        {tasks.length === 0 ? (
          <p className="text-xs text-neutral-400 text-center py-10 border border-dashed border-neutral-300 rounded-lg bg-white/50">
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
