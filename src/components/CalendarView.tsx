import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, HelpCircle } from 'lucide-react';
import type { Activity, Course, MoodleUser } from '../types/moodle';
import { getVisibleCoursesForUser } from '../utils/moodleLogic';

interface CalendarViewProps {
  currentUser: MoodleUser;
  courses: Course[];
  activities: Activity[];
  onOpenCourse: (courseId: string, activityId?: string) => void;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarView({
  currentUser,
  courses,
  activities,
  onOpenCourse,
}: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => new Date(2026, 11, 1));

  const visibleCourses = useMemo(
    () => getVisibleCoursesForUser(courses, currentUser),
    [courses, currentUser]
  );
  const courseMap = useMemo(
    () => new Map(visibleCourses.map((c) => [c.id, c])),
    [visibleCourses]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, { activity: Activity; course: Course }[]>();
    for (const act of activities) {
      if (!act.dueDate) continue;
      const course = courseMap.get(act.courseId);
      if (!course) continue;
      const arr = map.get(act.dueDate) || [];
      arr.push({ activity: act, course });
      map.set(act.dueDate, arr);
    }
    return map;
  }, [activities, courseMap]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const prevMonth = () => setCursor(new Date(year, month - 1, 1));
  const nextMonth = () => setCursor(new Date(year, month + 1, 1));

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1D2125]">Calendario académico</h1>
          <p className="text-sm text-[#495057]">
            Fechas límite de tareas y cuestionarios en tus cursos
          </p>
        </div>

        <div className="inline-flex items-center gap-2 bg-white border border-[#DEE2E6] rounded-md p-1 self-start">
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={prevMonth}
            className="p-1.5 rounded hover:bg-[#F4F6F8] text-[#495057] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm font-semibold text-[#1D2125] min-w-[140px] text-center">
            {MONTH_NAMES[month]} {year}
          </span>
          <button
            type="button"
            aria-label="Mes siguiente"
            onClick={nextMonth}
            className="p-1.5 rounded hover:bg-[#F4F6F8] text-[#495057] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#DEE2E6] rounded-lg overflow-hidden">
        <div className="grid grid-cols-7 bg-[#F8F9FA] border-b border-[#DEE2E6]">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 px-2 text-center text-xs font-semibold text-[#495057] border-r last:border-r-0 border-[#E9ECEF]"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-[#E9ECEF]">
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="min-h-[96px] bg-[#FAFBFD]" />;
            }
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayEvents = eventsByDate.get(dateStr) || [];
            return (
              <div key={dateStr} className="min-h-[96px] p-2 bg-white flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#495057] tabular-nums">{day}</span>
                {dayEvents.map(({ activity, course }) => (
                  <button
                    key={activity.id}
                    type="button"
                    onClick={() => onOpenCourse(course.id, activity.id)}
                    className="w-full text-left px-1.5 py-1 rounded bg-[#E8F5EE] hover:bg-[#007932] text-[#005C25] hover:text-white text-[11px] font-medium transition-colors flex items-center gap-1 truncate cursor-pointer"
                    title={`${course.shortName}: ${activity.title}`}
                  >
                    {activity.type === 'cuestionario' ? (
                      <HelpCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{activity.title}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
