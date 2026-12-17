import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Megaphone,
  Search,
  Users,
  Video,
} from 'lucide-react';
import type {
  Activity,
  Course,
  Message,
  MoodleUser,
  Submission,
} from '../types/moodle';
import {
  calculateCourseProgress,
  getPendingTimelineItems,
  getVisibleCoursesForUser,
} from '../utils/moodleLogic';
import { CourseBannerImage } from './MoodleIcons';

interface DashboardViewProps {
  centerName: string;
  currentUser: MoodleUser;
  users: MoodleUser[];
  courses: Course[];
  activities: Activity[];
  submissions: Submission[];
  messages: Message[];
  onOpenCourse: (courseId: string, activityId?: string) => void;
  onOpenCalendar: () => void;
  onOpenMessages: () => void;
  onOpenVideoRoom: () => void;
}

export function DashboardView({
  centerName,
  currentUser,
  users,
  courses,
  activities,
  submissions,
  messages,
  onOpenCourse,
  onOpenCalendar,
  onOpenMessages,
  onOpenVideoRoom,
}: DashboardViewProps) {
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [courseSearch, setCourseSearch] = useState('');

  const visibleCourses = useMemo(
    () => getVisibleCoursesForUser(courses, currentUser),
    [courses, currentUser]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return visibleCourses;
    return visibleCourses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [visibleCourses, courseSearch]);

  const timelineItems = useMemo(
    () => getPendingTimelineItems(courses, activities, submissions, currentUser),
    [courses, activities, submissions, currentUser]
  );

  const filteredTimeline = useMemo(() => {
    if (timelineFilter === 'pending') return timelineItems.filter((t) => !t.submitted);
    if (timelineFilter === 'done') return timelineItems.filter((t) => t.submitted);
    return timelineItems;
  }, [timelineItems, timelineFilter]);

  const announcements = useMemo(
    () =>
      messages
        .filter((m) => m.channel === 'announcement')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [messages]
  );

  const isStaff = currentUser.role === 'admin' || currentUser.role === 'teacher';

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Greeting Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#495057] mb-1">
            {centerName} · Área personal
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D2125] text-balance">
            ¡Hola de nuevo, {currentUser.fullName.split(' ')[0]}!
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenVideoRoom}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#CED4DA] bg-white text-[#1D2125] hover:bg-[#F8F9FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Video className="w-4 h-4 text-[#007932]" aria-hidden="true" />
            <span>Sala de videoconferencias</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Column: Timeline + Courses Overview */}
        <div className="lg:col-span-8 space-y-6">
          {/* Línea de tiempo */}
          <section
            aria-labelledby="timeline-heading"
            className="bg-white border border-[#DEE2E6] rounded-lg p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E9ECEF]">
              <div>
                <h2 id="timeline-heading" className="font-display text-lg font-bold text-[#1D2125]">
                  Línea de tiempo
                </h2>
                <p className="text-xs text-[#6C757D]">
                  Próximas entregas de tareas y cuestionarios en tus aulas
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-[#F4F6F8] rounded-md self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setTimelineFilter('all')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    timelineFilter === 'all'
                      ? 'bg-white text-[#1D2125] shadow-xs'
                      : 'text-[#495057] hover:text-[#1D2125]'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineFilter('pending')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    timelineFilter === 'pending'
                      ? 'bg-white text-[#1D2125] shadow-xs'
                      : 'text-[#495057] hover:text-[#1D2125]'
                  }`}
                >
                  Pendientes
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineFilter('done')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    timelineFilter === 'done'
                      ? 'bg-white text-[#1D2125] shadow-xs'
                      : 'text-[#495057] hover:text-[#1D2125]'
                  }`}
                >
                  Realizadas
                </button>
              </div>
            </div>

            {filteredTimeline.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#6C757D]">
                No hay actividades en esta vista de la línea de tiempo.
              </div>
            ) : (
              <ul className="divide-y divide-[#E9ECEF]">
                {filteredTimeline.slice(0, 6).map(({ activity, course, submitted, submission }) => (
                  <li
                    key={activity.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 w-8 h-8 rounded-md bg-[#E8F5EE] text-[#007932] flex items-center justify-center shrink-0">
                        {activity.type === 'cuestionario' ? (
                          <HelpCircle className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <FileText className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenCourse(course.id, activity.id)}
                          className="text-sm font-semibold text-[#1D2125] hover:text-[#007932] hover:underline text-left truncate block max-w-full cursor-pointer"
                        >
                          {activity.title}
                        </button>
                        <p className="text-xs text-[#6C757D] mt-0.5">
                          <span>{course.shortName}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{activity.type === 'cuestionario' ? 'Cuestionario' : 'Tarea'}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="tabular-nums">
                            Fecha límite: {activity.dueDate || 'Sin fecha'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {submitted ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007932] tabular-nums">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          {submission?.status === 'graded'
                            ? `Calificado: ${submission.score}/${submission.maxScore}`
                            : 'Entregado'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Pendiente
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenCourse(course.id, activity.id)}
                        className="px-3 py-1.5 text-xs font-medium text-[#007932] border border-[#007932]/30 hover:bg-[#E8F5EE] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {submitted ? 'Revisar' : activity.type === 'cuestionario' ? 'Intentar' : 'Entregar'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Vista general de curso */}
          <section
            aria-labelledby="courses-overview-heading"
            className="bg-white border border-[#DEE2E6] rounded-lg p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E9ECEF]">
              <div>
                <h2
                  id="courses-overview-heading"
                  className="font-display text-lg font-bold text-[#1D2125]"
                >
                  Vista general de curso
                </h2>
                <p className="text-xs text-[#6C757D]">
                  {visibleCourses.length}{' '}
                  {visibleCourses.length === 1 ? 'aula virtual disponible' : 'aulas virtuales disponibles'}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  className="w-4 h-4 text-[#6C757D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Buscar cursos"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Buscar asignatura..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#CED4DA] rounded-md bg-white text-[#1D2125] focus:outline-none focus:ring-2 focus:ring-[#007932]/30 focus:border-[#007932]"
                />
              </div>
            </div>

            {filteredCourses.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#6C757D]">
                {visibleCourses.length === 0
                  ? 'Todavía no hay cursos creados.'
                  : 'No se encontraron cursos con ese criterio.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                {filteredCourses.map((course) => {
                  const courseActs = activities.filter((a) => a.courseId === course.id);
                  const progress = calculateCourseProgress(
                    activities,
                    submissions,
                    course.id,
                    currentUser.username
                  );
                  return (
                    <article
                      key={course.id}
                      className="border border-[#DEE2E6] rounded-lg overflow-hidden bg-white flex flex-col justify-between hover:border-[#007932]/60 transition-colors"
                    >
                      <div>
                        <CourseBannerImage
                          bannerKey={course.bannerKey}
                          alt={`Portada de ${course.title}`}
                          className="w-full h-32 object-cover"
                        />
                        <div className="p-4">
                          <p className="text-xs text-[#6C757D] mb-1">
                            <span>{course.shortName}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{course.category}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">
                              {courseActs.length}{' '}
                              {courseActs.length === 1 ? 'actividad' : 'actividades'}
                            </span>
                          </p>
                          <h3 className="font-display text-base font-bold text-[#1D2125] mb-1.5">
                            {course.title}
                          </h3>
                          <p className="text-xs text-[#495057] line-clamp-2">
                            {course.description || 'Aula virtual de Moodle Centros Málaga.'}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-2 border-t border-[#F1F3F5] space-y-3">
                        {!isStaff ? (
                          <div>
                            <div className="flex items-center justify-between text-xs text-[#495057] mb-1">
                              <span>Progreso completado</span>
                              <span className="font-semibold tabular-nums">
                                {progress.percentage}% ({progress.completed}/{progress.total})
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#E9ECEF] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#007932] rounded-full transition-all"
                                style={{ width: `${progress.percentage}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-[#6C757D]">
                            Docente responsable: <span className="font-medium text-[#1D2125]">{course.teacherUsername}</span>
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenCourse(course.id)}
                          className="w-full py-2 px-3 bg-[#007932] hover:bg-[#005C25] text-white text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Entrar en el aula</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Drawer Blocks (Moodle Blocks) */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Punto de encuentro / Avisos recientes */}
          <section
            aria-labelledby="announcements-heading"
            className="bg-white border border-[#DEE2E6] rounded-lg p-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9ECEF]">
              <h2
                id="announcements-heading"
                className="font-display text-base font-bold text-[#1D2125] flex items-center gap-2"
              >
                <Megaphone className="w-4 h-4 text-[#007932]" aria-hidden="true" />
                <span>Punto de encuentro</span>
              </h2>
              <button
                type="button"
                onClick={onOpenMessages}
                className="text-xs font-medium text-[#007932] hover:underline whitespace-nowrap cursor-pointer"
              >
                Ver todos
              </button>
            </div>

            {announcements.length === 0 ? (
              <p className="text-xs text-[#6C757D] pt-3">No hay avisos recientes.</p>
            ) : (
              <ul className="divide-y divide-[#E9ECEF] pt-1">
                {announcements.map((msg) => (
                  <li key={msg.id} className="py-3">
                    <p className="text-sm font-semibold text-[#1D2125]">{msg.subject}</p>
                    <p className="text-xs text-[#495057] mt-1 line-clamp-3">{msg.body}</p>
                    <p className="text-[11px] text-[#6C757D] mt-1.5">
                      {msg.senderFullName} · {new Date(msg.createdAt).toLocaleDateString('es-ES')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Calendario próximo */}
          <section
            aria-labelledby="mini-cal-heading"
            className="bg-white border border-[#DEE2E6] rounded-lg p-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9ECEF]">
              <h2
                id="mini-cal-heading"
                className="font-display text-base font-bold text-[#1D2125] flex items-center gap-2"
              >
                <CalendarIcon className="w-4 h-4 text-[#007932]" aria-hidden="true" />
                <span>Eventos próximos</span>
              </h2>
              <button
                type="button"
                onClick={onOpenCalendar}
                className="text-xs font-medium text-[#007932] hover:underline whitespace-nowrap cursor-pointer"
              >
                Abrir calendario
              </button>
            </div>
            {timelineItems.length === 0 ? (
              <p className="text-xs text-[#6C757D] pt-3">No hay eventos próximos.</p>
            ) : (
              <ul className="space-y-2.5 pt-3">
                {timelineItems.slice(0, 4).map(({ activity, course }) => (
                  <li key={activity.id} className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onOpenCourse(course.id, activity.id)}
                      className="text-left text-[#1D2125] hover:text-[#007932] hover:underline truncate cursor-pointer"
                    >
                      {activity.title}
                    </button>
                    <span className="font-mono text-[11px] text-[#6C757D] tabular-nums shrink-0">
                      {activity.dueDate || '—'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Usuarios del centro */}
          <section
            aria-labelledby="online-users-heading"
            className="bg-white border border-[#DEE2E6] rounded-lg p-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9ECEF]">
              <h2
                id="online-users-heading"
                className="font-display text-base font-bold text-[#1D2125] flex items-center gap-2"
              >
                <Users className="w-4 h-4 text-[#007932]" aria-hidden="true" />
                <span>Comunidad del centro</span>
              </h2>
              <span className="text-xs text-[#6C757D] tabular-nums">
                {users.length} {users.length === 1 ? 'cuenta' : 'cuentas'}
              </span>
            </div>
            <ul className="divide-y divide-[#F1F3F5] pt-1">
              {users.slice(0, 6).map((u) => (
                <li key={u.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#1D2125] truncate">{u.fullName}</span>
                  <span className="text-[#6C757D] shrink-0">
                    {u.role === 'admin'
                      ? 'Gestor'
                      : u.role === 'teacher'
                      ? 'Profesorado'
                      : u.groupLabel || 'Alumnado'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
