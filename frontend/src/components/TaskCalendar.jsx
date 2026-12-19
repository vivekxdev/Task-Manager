import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths
} from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

const priorityDot = {
  low: 'bg-neutral-400',
  medium: 'bg-warning-500',
  high: 'bg-danger-500',
  urgent: 'bg-danger-900'
};

export default function TaskCalendar({ tasks }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const tasksWithDue = tasks.filter((t) => Boolean(t.dueDate));

  return (
    <section className="space-y-4" aria-label="Task calendar">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-neutral-900">
          {format(currentMonth, 'MMMM yyyy')}
        </h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className="btn-outline btn-icon-sm"
            aria-label="Previous month"
            onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setCurrentMonth(new Date())}
          >
            Today
          </button>
          <button
            type="button"
            className="btn-outline btn-icon-sm"
            aria-label="Next month"
            onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
          >
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto scrollbar-thin rounded-xl border border-neutral-200">
        <div className="min-w-[640px] grid grid-cols-7 gap-px bg-neutral-200">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="bg-neutral-50 px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 text-center">
              {day}
            </div>
          ))}
          {days.map((day) => {
            const dayTasks = tasksWithDue.filter((t) => isSameDay(new Date(t.dueDate), day));
            const inMonth = isSameMonth(day, currentMonth);
            const today = isToday(day);
            return (
              <div
                key={day.toISOString()}
                className={`min-h-[104px] p-2 bg-white ${inMonth ? '' : 'bg-neutral-50/70 text-neutral-400'}`}
              >
                <div className="mb-1.5">
                  <span className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full ${
                    today ? 'bg-primary-600 text-white' : ''
                  }`}>
                    {format(day, 'd')}
                  </span>
                </div>
                <div className="space-y-1">
                  {dayTasks.slice(0, 3).map((t) => (
                    <Link
                      key={t._id}
                      to={`/tasks/${t._id}`}
                      className="block rounded-md px-1.5 py-1 text-[11px] font-medium bg-primary-50 text-primary-800 hover:bg-primary-100 truncate transition-colors"
                      title={t.title}
                    >
                      <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${priorityDot[t.priority] || 'bg-neutral-400'}`} />
                      {t.title}
                    </Link>
                  ))}
                  {dayTasks.length > 3 && (
                    <span className="block text-[10px] font-medium text-neutral-500 pl-1">
                      +{dayTasks.length - 3} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
