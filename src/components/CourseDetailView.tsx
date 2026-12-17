import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit3,
  ExternalLink,
  FileText,
  HelpCircle,
  Megaphone,
  Plus,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  Activity,
  ActivityType,
  Course,
  Message,
  MoodleUser,
  QuizQuestion,
  Submission,
} from '../types/moodle';
import { slugifyId } from '../utils/moodleLogic';
import { CourseBannerImage } from './MoodleIcons';
import { QuizPlayerModal } from './QuizPlayerModal';

interface CourseDetailViewProps {
  course: Course;
  currentUser: MoodleUser;
  users: MoodleUser[];
  activities: Activity[];
  submissions: Submission[];
  messages: Message[];
  editMode: boolean;
  initialActivityId?: string;
  onBack: () => void;
  onToggleEditMode: () => void;
  onUpdateCourse: (updated: Course) => void;
  onSaveActivity: (activity: Activity) => void;
  onDeleteActivity: (activityId: string) => void;
  onSaveSubmission: (submission: Submission) => void;
  onToggleEnrollment: (userId: string, courseId: string) => void;
  onPostAnnouncement: (msg: Message) => void;
  onOpenVideoRoom: () => void;
}

export function CourseDetailView({
  course,
  currentUser,
  users,
  activities,
  submissions,
  messages,
  editMode,
  initialActivityId,
  onBack,
  onToggleEditMode,
  onUpdateCourse,
  onSaveActivity,
  onDeleteActivity,
  onSaveSubmission,
  onToggleEnrollment,
  onPostAnnouncement,
  onOpenVideoRoom,
}: CourseDetailViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'curso' | 'participantes' | 'calificaciones' | 'foro'>('curso');
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});

  // Selected activity states
  const [selectedTask, setSelectedTask] = useState<Activity | null>(null);
  const [selectedQuiz, setSelectedQuiz] = useState<Activity | null>(null);

  // Task submission state
  const [taskResponse, setTaskResponse] = useState('');
  const [taskFile, setTaskFile] = useState('');

  // Teacher grading state
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: string; feedback: string }>>({});

  // Add / Edit Activity Modal
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [actSectionIdx, setActSectionIdx] = useState(0);
  const [actType, setActType] = useState<ActivityType>('tarea');
  const [actTitle, setActTitle] = useState('');
  const [actInstructions, setActInstructions] = useState('');
  const [actDueDate, setActDueDate] = useState('2026-12-30');
  const [actMaxScore, setActMaxScore] = useState('10');
  const [actTimeLimit, setActTimeLimit] = useState('15');
  const [actResourceUrl, setActResourceUrl] = useState('');
  const [actQuestions, setActQuestions] = useState<QuizQuestion[]>([]);
  const [actError, setActError] = useState('');

  // Section add
  const [newSectionTitle, setNewSectionTitle] = useState('');

  // Forum announcement
  const [forumSubject, setForumSubject] = useState('');
  const [forumBody, setForumBody] = useState('');

  const isStaff = currentUser.role === 'admin' || currentUser.role === 'teacher';

  const courseActivities = useMemo(
    () => activities.filter((a) => a.courseId === course.id),
    [activities, course.id]
  );

  const courseAnnouncements = useMemo(
    () =>
      messages
        .filter((m) => m.channel === 'announcement' && (!m.courseId || m.courseId === course.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [messages, course.id]
  );

  const enrolledStudents = useMemo(
    () => users.filter((u) => u.role === 'student' && u.enrolledCourseIds.includes(course.id)),
    [users, course.id]
  );

  const gradableActivities = useMemo(
    () => courseActivities.filter((a) => a.type === 'tarea' || a.type === 'cuestionario'),
    [courseActivities]
  );

  useEffect(() => {
    if (!initialActivityId) return;
    const target = courseActivities.find((a) => a.id === initialActivityId);
    if (!target) return;
    if (target.type === 'cuestionario') {
      setSelectedQuiz(target);
    } else if (target.type === 'tarea') {
      openTaskModal(target);
    } else if (target.type === 'foro') {
      setActiveSubTab('foro');
    }
  }, [initialActivityId]);

  function openTaskModal(act: Activity) {
    const existing = submissions.find(
      (s) => s.activityId === act.id && s.studentUsername === currentUser.username
    );
    setTaskResponse(existing?.textResponse || '');
    setTaskFile(existing?.attachmentName || '');
    setSelectedTask(act);
  }

  function openCreateActivity(sectionIndex: number, defaultType: ActivityType = 'tarea') {
    setEditingActivityId(null);
    setActSectionIdx(sectionIndex);
    setActType(defaultType);
    setActTitle('');
    setActInstructions('');
    setActDueDate('2026-12-30');
    setActMaxScore('10');
    setActTimeLimit('15');
    setActResourceUrl('');
    setActError('');
    setActQuestions(
      defaultType === 'cuestionario'
        ? [
            {
              id: slugifyId('q', '1'),
              prompt: '',
              options: ['', '', '', ''],
              correctIndex: 0,
              points: 5,
              explanation: '',
            },
          ]
        : []
    );
    setActivityModalOpen(true);
  }

  function openEditActivity(act: Activity) {
    setEditingActivityId(act.id);
    setActSectionIdx(act.sectionIndex);
    setActType(act.type);
    setActTitle(act.title);
    setActInstructions(act.instructions || '');
    setActDueDate(act.dueDate || '');
    setActMaxScore(String(act.maxScore || 10));
    setActTimeLimit(String(act.timeLimitMinutes || 15));
    setActResourceUrl(act.resourceUrl || '');
    setActQuestions(act.questions.length > 0 ? structuredClone(act.questions) : []);
    setActError('');
    setActivityModalOpen(true);
  }

  const handleSaveActivityForm = (e: React.FormEvent) => {
    e.preventDefault();
    setActError('');
    if (actTitle.trim().length < 2) {
      setActError('El título de la actividad es obligatorio.');
      return;
    }
    if (actType === 'cuestionario') {
      if (actQuestions.length === 0) {
        setActError('Añade al menos una pregunta al cuestionario.');
        return;
      }
      for (let i = 0; i < actQuestions.length; i++) {
        const q = actQuestions[i];
        if (!q.prompt.trim() || q.options.some((o) => !o.trim())) {
          setActError(`Completa el enunciado y las opciones de la pregunta ${i + 1}.`);
          return;
        }
      }
    }

    const now = new Date().toISOString();
    const existing = editingActivityId
      ? courseActivities.find((a) => a.id === editingActivityId)
      : undefined;

    const activity: Activity = {
      id: existing?.id || slugifyId('act', actTitle),
      courseId: course.id,
      sectionIndex: actSectionIdx,
      type: actType,
      title: actTitle.trim().slice(0, 160),
      instructions: actInstructions.trim().slice(0, 4000),
      dueDate: actDueDate || undefined,
      maxScore: Number(actMaxScore) || 0,
      timeLimitMinutes: actType === 'cuestionario' ? Number(actTimeLimit) || 15 : undefined,
      questions: actType === 'cuestionario' ? actQuestions : [],
      resourceUrl: actType === 'recurso' ? actResourceUrl.trim() : undefined,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    onSaveActivity(activity);
    setActivityModalOpen(false);
  };

  const handleSubmitTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    if (!taskResponse.trim() && !taskFile.trim()) return;
    const existing = submissions.find(
      (s) => s.activityId === selectedTask.id && s.studentUsername === currentUser.username
    );
    const now = new Date().toISOString();
    onSaveSubmission({
      id: existing?.id || slugifyId('sub', `${selectedTask.id}-${currentUser.username}`),
      activityId: selectedTask.id,
      courseId: course.id,
      studentUsername: currentUser.username,
      studentFullName: currentUser.fullName,
      textResponse: taskResponse.trim().slice(0, 4000),
      attachmentName: taskFile.trim().slice(0, 200),
      quizAnswers: [],
      score: existing?.score,
      maxScore: selectedTask.maxScore || 10,
      status: existing?.status === 'graded' ? 'graded' : 'submitted',
      feedback: existing?.feedback,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
    setSelectedTask(null);
  };

  const handleGradeSubmission = (sub: Submission) => {
    const draft = gradeInputs[sub.id];
    if (!draft) return;
    const numScore = Math.min(sub.maxScore, Math.max(0, Number(draft.score) || 0));
    onSaveSubmission({
      ...sub,
      score: numScore,
      feedback: draft.feedback.trim().slice(0, 1000),
      status: 'graded',
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    onUpdateCourse({
      ...course,
      sections: [...course.sections, newSectionTitle.trim().slice(0, 100)],
      updatedAt: new Date().toISOString(),
    });
    setNewSectionTitle('');
  };

  const handlePostForum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forumSubject.trim() || !forumBody.trim()) return;
    onPostAnnouncement({
      id: slugifyId('msg', forumSubject),
      channel: 'announcement',
      courseId: course.id,
      senderUsername: currentUser.username,
      senderFullName: currentUser.fullName,
      subject: forumSubject.trim().slice(0, 160),
      body: forumBody.trim().slice(0, 2000),
      createdAt: new Date().toISOString(),
    });
    setForumSubject('');
    setForumBody('');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      {/* Breadcrumbs */}
      <nav aria-label="Ruta de navegación" className="mb-4 flex items-center gap-2 text-xs text-[#495057]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 hover:text-[#007932] font-medium cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Área personal</span>
        </button>
        <span aria-hidden="true">/</span>
        <span>Mis cursos</span>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[#1D2125]">{course.shortName}</span>
      </nav>

      {/* Course Header Card */}
      <div className="bg-white border border-[#DEE2E6] rounded-lg overflow-hidden mb-6">
        <div className="relative min-h-[190px] sm:h-48">
          <CourseBannerImage
            bannerKey={course.bannerKey}
            alt={course.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/25" />
          <div className="relative h-full min-h-[190px] sm:min-h-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
            <div>
              <p className="text-xs text-emerald-100 font-medium mb-1">
                {course.shortName} · {course.category}
              </p>
              <h1 className="font-display text-xl sm:text-3xl font-bold leading-tight">
                {course.title}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenVideoRoom}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/95 hover:bg-white text-[#1D2125] text-xs font-semibold cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-[#007932]" aria-hidden="true" />
                <span>Sala Webex / Video</span>
              </button>
              {isStaff && (
                <button
                  type="button"
                  onClick={onToggleEditMode}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    editMode
                      ? 'bg-[#007932] text-white'
                      : 'bg-white/95 text-[#1D2125] hover:bg-white'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editMode ? 'Edición activa' : 'Activar edición'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Moodle Secondary Course Navigation */}
        <div className="px-4 sm:px-6 border-t border-[#DEE2E6] flex items-center gap-4 sm:gap-6 overflow-x-auto">
          {[
            { id: 'curso', label: 'Curso' },
            { id: 'participantes', label: 'Participantes' },
            { id: 'calificaciones', label: 'Calificaciones' },
            { id: 'foro', label: 'Punto de encuentro' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as typeof activeSubTab)}
              className={`py-3.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                activeSubTab === tab.id
                  ? 'border-[#007932] text-[#007932] font-semibold'
                  : 'border-transparent text-[#495057] hover:text-[#1D2125]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Curso */}
      {activeSubTab === 'curso' && (
        <div className="space-y-4">
          {course.sections.map((sectionTitle, sIdx) => {
            const items = courseActivities.filter((a) => a.sectionIndex === sIdx);
            const isCollapsed = Boolean(collapsedSections[sIdx]);
            return (
              <section
                key={`${sIdx}-${sectionTitle}`}
                className="bg-white border border-[#DEE2E6] rounded-lg overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#FAFBFD] border-b border-[#E9ECEF] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedSections((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))
                    }
                    className="flex items-center gap-2 text-left font-display text-base font-bold text-[#1D2125] cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-[#495057]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#495057]" />
                    )}
                    <span>{sectionTitle}</span>
                  </button>

                  {isStaff && editMode && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCreateActivity(sIdx, 'tarea')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-[#CED4DA] hover:border-[#007932] text-[#1D2125] rounded cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#007932]" />
                        <span>Añadir actividad o recurso</span>
                      </button>
                    </div>
                  )}
                </div>

                {!isCollapsed && (
                  <div className="divide-y divide-[#E9ECEF]">
                    {items.length === 0 ? (
                      <div className="px-5 py-6 text-xs text-[#6C757D]">
                        No hay actividades en este tema todavía.
                      </div>
                    ) : (
                      items.map((act) => {
                        const mySub = submissions.find(
                          (s) => s.activityId === act.id && s.studentUsername === currentUser.username
                        );
                        const totalSubs = submissions.filter((s) => s.activityId === act.id).length;

                        return (
                          <div
                            key={act.id}
                            className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFD] transition-colors"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-md bg-[#E8F5EE] text-[#007932] flex items-center justify-center shrink-0 mt-0.5">
                                {act.type === 'cuestionario' ? (
                                  <HelpCircle className="w-4 h-4" />
                                ) : act.type === 'recurso' ? (
                                  <BookOpen className="w-4 h-4" />
                                ) : act.type === 'foro' ? (
                                  <Megaphone className="w-4 h-4" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (act.type === 'cuestionario') setSelectedQuiz(act);
                                    else if (act.type === 'tarea') openTaskModal(act);
                                    else if (act.type === 'foro') setActiveSubTab('foro');
                                    else if (act.resourceUrl)
                                      window.open(act.resourceUrl, '_blank', 'noopener,noreferrer');
                                  }}
                                  className="text-sm font-semibold text-[#1D2125] hover:text-[#007932] hover:underline text-left cursor-pointer"
                                >
                                  {act.title}
                                </button>
                                <p className="text-xs text-[#495057] mt-0.5 line-clamp-2">
                                  {act.instructions || 'Actividad del aula virtual.'}
                                </p>
                                <p className="text-[11px] text-[#6C757D] mt-1">
                                  <span>
                                    {act.type === 'cuestionario'
                                      ? `Cuestionario · ${act.questions.length} preguntas`
                                      : act.type === 'tarea'
                                      ? 'Tarea'
                                      : act.type === 'foro'
                                      ? 'Foro de avisos'
                                      : 'Recurso educativo'}
                                  </span>
                                  {act.dueDate && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span className="tabular-nums">Entrega: {act.dueDate}</span>
                                    </>
                                  )}
                                  {isStaff && (act.type === 'tarea' || act.type === 'cuestionario') && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span className="tabular-nums">
                                      {totalSubs} {totalSubs === 1 ? 'entrega' : 'entregas'}
                                    </span>
                                    </>
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {mySub && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#007932] tabular-nums mr-1">
                                  <CheckCircle2 className="w-4 h-4" />
                                  {mySub.status === 'graded'
                                    ? `${mySub.score}/${mySub.maxScore}`
                                    : 'Entregada'}
                                </span>
                              )}

                              {act.type === 'cuestionario' && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedQuiz(act)}
                                  className="px-3 py-1.5 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer whitespace-nowrap"
                                >
                                  {mySub ? 'Revisar / Reintentar' : 'Realizar cuestionario'}
                                </button>
                              )}

                              {act.type === 'tarea' && (
                                <button
                                  type="button"
                                  onClick={() => openTaskModal(act)}
                                  className="px-3 py-1.5 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer whitespace-nowrap"
                                >
                                  {isStaff ? 'Ver entregas y calificar' : mySub ? 'Ver entrega' : 'Agregar entrega'}
                                </button>
                              )}

                              {act.type === 'recurso' && act.resourceUrl && (
                                <a
                                  href={act.resourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#CED4DA] rounded-md text-[#1D2125] hover:bg-[#F4F6F8]"
                                >
                                  <span>Abrir enlace</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}

                              {isStaff && editMode && (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`Editar ${act.title}`}
                                    onClick={() => openEditActivity(act)}
                                    className="p-1.5 rounded border border-[#CED4DA] text-[#495057] hover:text-[#1D2125] cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar ${act.title}`}
                                    onClick={() => onDeleteActivity(act.id)}
                                    className="p-1.5 rounded border border-[#CED4DA] text-[#DC2626] hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {isStaff && editMode && (
            <form
              onSubmit={handleAddSection}
              className="bg-white border border-dashed border-[#CED4DA] rounded-lg p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <label htmlFor="new-section-input" className="sr-only">
                Título del nuevo tema
              </label>
              <input
                id="new-section-input"
                type="text"
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="Ej. Tema 3 · Geometría analítica"
                className="flex-1 px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#007932] hover:bg-[#005C25] text-white text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Añadir sección / tema</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Tab: Participantes */}
      {activeSubTab === 'participantes' && (
        <section className="bg-white border border-[#DEE2E6] rounded-lg p-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#E9ECEF] mb-4">
            <h2 className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#007932]" aria-hidden="true" />
              <span>Participantes del aula</span>
            </h2>
            <span className="text-xs text-[#6C757D] tabular-nums">
              {enrolledStudents.length} estudiantes matriculados
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#DEE2E6] text-xs text-[#495057]">
                  <th className="py-2.5 px-3 font-semibold">Nombre completo</th>
                  <th className="py-2.5 px-3 font-semibold">Usuario IdEA</th>
                  <th className="py-2.5 px-3 font-semibold">Rol / Grupo</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Matrícula</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {users.map((u) => {
                  const isEnrolled =
                    u.role !== 'student' || u.enrolledCourseIds.includes(course.id);
                  return (
                    <tr key={u.id} className="hover:bg-[#FAFBFD]">
                      <td className="py-2.5 px-3 font-medium text-[#1D2125]">{u.fullName}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[#495057]">{u.username}</td>
                      <td className="py-2.5 px-3 text-xs text-[#495057]">
                        {u.role === 'admin'
                          ? 'Gestor / Profesorado'
                          : u.role === 'teacher'
                          ? 'Profesorado'
                          : u.groupLabel || 'Alumnado'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {u.role !== 'student' ? (
                          <span className="text-xs text-[#007932] font-medium">Docente</span>
                        ) : isStaff ? (
                          <button
                            type="button"
                            onClick={() => onToggleEnrollment(u.id, course.id)}
                            className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                              isEnrolled
                                ? 'bg-[#E8F5EE] border-[#007932]/30 text-[#005C25]'
                                : 'bg-white border-[#CED4DA] text-[#495057]'
                            }`}
                          >
                            {isEnrolled ? 'Matriculado' : 'Matricular'}
                          </button>
                        ) : (
                          <span className="text-xs text-[#495057]">
                            {isEnrolled ? 'Matriculado' : 'No matriculado'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab: Calificaciones */}
      {activeSubTab === 'calificaciones' && (
        <section className="bg-white border border-[#DEE2E6] rounded-lg p-5">
          <h2 className="font-display text-lg font-bold text-[#1D2125] mb-4">
            Libro de calificaciones · {course.shortName}
          </h2>
          {gradableActivities.length === 0 ? (
            <p className="text-sm text-[#6C757D]">No hay tareas ni cuestionarios evaluables.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEE2E6] text-xs text-[#495057]">
                    <th className="py-2.5 px-3 font-semibold">Alumnado</th>
                    {gradableActivities.map((act) => (
                      <th key={act.id} className="py-2.5 px-3 font-semibold text-right">
                        {act.title}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-semibold text-right">Media (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {(isStaff ? enrolledStudents : [currentUser]).map((student) => {
                    let sumPct = 0;
                    let countPct = 0;
                    return (
                      <tr key={student.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-2.5 px-3 font-medium text-[#1D2125]">
                          {student.fullName}
                        </td>
                        {gradableActivities.map((act) => {
                          const sub = submissions.find(
                            (s) =>
                              s.activityId === act.id &&
                              s.studentUsername === student.username
                          );
                          if (sub?.status === 'graded' && typeof sub.score === 'number' && sub.maxScore > 0) {
                            sumPct += (sub.score / sub.maxScore) * 100;
                            countPct += 1;
                          }
                          return (
                            <td
                              key={act.id}
                              className="py-2.5 px-3 text-right tabular-nums text-xs"
                            >
                              {!sub
                                ? '—'
                                : sub.status === 'graded'
                                ? `${sub.score} / ${sub.maxScore}`
                                : 'Pendiente de corregir'}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#007932]">
                          {countPct > 0 ? `${Math.round(sumPct / countPct)}%` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab: Punto de encuentro */}
      {activeSubTab === 'foro' && (
        <section className="bg-white border border-[#DEE2E6] rounded-lg p-5 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1D2125]">
              Punto de encuentro · {course.title}
            </h2>
            <p className="text-xs text-[#495057]">
              Espacio oficial de comunicación y avisos entre profesorado y alumnado
            </p>
          </div>

          {isStaff && (
            <form
              onSubmit={handlePostForum}
              className="p-4 bg-[#FAFBFD] border border-[#DEE2E6] rounded-lg space-y-3"
            >
              <h3 className="text-sm font-semibold text-[#1D2125]">Publicar nuevo aviso</h3>
              <div>
                <label htmlFor="forum-subject" className="sr-only">
                  Asunto del aviso
                </label>
                <input
                  id="forum-subject"
                  type="text"
                  value={forumSubject}
                  onChange={(e) => setForumSubject(e.target.value)}
                  placeholder="Asunto del aviso..."
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                />
              </div>
              <div>
                <label htmlFor="forum-body" className="sr-only">
                  Mensaje del aviso
                </label>
                <textarea
                  id="forum-body"
                  rows={3}
                  value={forumBody}
                  onChange={(e) => setForumBody(e.target.value)}
                  placeholder="Escribe el comunicado para el alumnado..."
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#007932] hover:bg-[#005C25] text-white text-xs font-semibold rounded-md cursor-pointer"
              >
                Publicar en Punto de encuentro
              </button>
            </form>
          )}

          <div className="divide-y divide-[#E9ECEF]">
            {courseAnnouncements.length === 0 ? (
              <p className="text-sm text-[#6C757D]">No hay comunicados publicados.</p>
            ) : (
              courseAnnouncements.map((msg) => (
                <article key={msg.id} className="py-4">
                  <h3 className="text-sm font-bold text-[#1D2125]">{msg.subject}</h3>
                  <p className="text-xs text-[#6C757D] mt-0.5">
                    {msg.senderFullName} · {new Date(msg.createdAt).toLocaleString('es-ES')}
                  </p>
                  <p className="text-sm text-[#343A40] mt-2 whitespace-pre-line">{msg.body}</p>
                </article>
              ))
            )}
          </div>
        </section>
      )}

      {/* Modal: Tarea Submission / Teacher Grading */}
      {selectedTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-2xl w-full p-6 my-auto">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E9ECEF] mb-4">
              <div>
                <h2 id="task-modal-title" className="font-display text-lg font-bold text-[#1D2125]">
                  {selectedTask.title}
                </h2>
                <p className="text-xs text-[#6C757D]">
                  Fecha límite: {selectedTask.dueDate || 'Sin límite'} · Máximo:{' '}
                  <span className="tabular-nums">{selectedTask.maxScore} puntos</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar tarea"
                onClick={() => setSelectedTask(null)}
                className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-5 p-3.5 bg-[#FAFBFD] border border-[#E9ECEF] rounded text-sm text-[#343A40]">
              {selectedTask.instructions || 'Sigue las indicaciones del profesorado.'}
            </div>

            {isStaff ? (
              <div className="space-y-4 max-h-[55vh] overflow-y-auto">
                <h3 className="text-sm font-bold text-[#1D2125]">
                  Entregas recibidas (
                  {submissions.filter((s) => s.activityId === selectedTask.id).length})
                </h3>
                {submissions.filter((s) => s.activityId === selectedTask.id).length === 0 ? (
                  <p className="text-xs text-[#6C757D]">
                    Ningún estudiante ha entregado esta tarea todavía.
                  </p>
                ) : (
                  submissions
                    .filter((s) => s.activityId === selectedTask.id)
                    .map((sub) => {
                      const draft = gradeInputs[sub.id] || {
                        score: sub.score !== undefined ? String(sub.score) : '',
                        feedback: sub.feedback || '',
                      };
                      return (
                        <div key={sub.id} className="border border-[#DEE2E6] rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#1D2125]">
                              {sub.studentFullName} ({sub.studentUsername})
                            </span>
                            <span
                              className={`font-semibold ${
                                sub.status === 'graded' ? 'text-[#007932]' : 'text-amber-700'
                              }`}
                            >
                              {sub.status === 'graded'
                                ? `Calificada: ${sub.score}/${sub.maxScore}`
                                : 'Pendiente de calificación'}
                            </span>
                          </div>
                          {sub.textResponse && (
                            <p className="text-sm text-[#343A40] bg-[#FAFBFD] p-2.5 rounded border border-[#F1F3F5]">
                              {sub.textResponse}
                            </p>
                          )}
                          {sub.attachmentName && (
                            <p className="text-xs text-[#495057]">
                              Archivo adjunto: <span className="font-mono">{sub.attachmentName}</span>
                            </p>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                            <input
                              type="number"
                              min={0}
                              max={sub.maxScore}
                              step="0.5"
                              aria-label={`Nota para ${sub.studentFullName}`}
                              value={draft.score}
                              onChange={(e) =>
                                setGradeInputs((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, score: e.target.value },
                                }))
                              }
                              placeholder={`0 - ${sub.maxScore}`}
                              className="px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded"
                            />
                            <input
                              type="text"
                              aria-label={`Comentario para ${sub.studentFullName}`}
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeInputs((prev) => ({
                                  ...prev,
                                  [sub.id]: { ...draft, feedback: e.target.value },
                                }))
                              }
                              placeholder="Retroalimentación..."
                              className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded"
                            />
                            <button
                              type="button"
                              onClick={() => handleGradeSubmission(sub)}
                              className="px-3 py-1.5 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded cursor-pointer"
                            >
                              Guardar nota
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitTask} className="space-y-4">
                <div>
                  <label htmlFor="task-text" className="block text-xs font-semibold text-[#1D2125] mb-1">
                    Texto en línea de la entrega
                  </label>
                  <textarea
                    id="task-text"
                    rows={4}
                    value={taskResponse}
                    onChange={(e) => setTaskResponse(e.target.value)}
                    placeholder="Escribe aquí tu respuesta o enlace al documento..."
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="task-file" className="block text-xs font-semibold text-[#1D2125] mb-1">
                    Nombre o referencia del archivo adjunto (opcional)
                  </label>
                  <input
                    id="task-file"
                    type="text"
                    value={taskFile}
                    onChange={(e) => setTaskFile(e.target.value)}
                    placeholder="Nombre del archivo adjunto (ej. entrega.pdf)"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>

                {(() => {
                  const mySub = submissions.find(
                    (s) =>
                      s.activityId === selectedTask.id &&
                      s.studentUsername === currentUser.username
                  );
                  if (!mySub || mySub.status !== 'graded') return null;
                  return (
                    <div className="p-3 bg-[#E8F5EE] border border-[#007932]/30 rounded text-xs text-[#005C25]">
                      <p className="font-bold">
                        Calificación: {mySub.score} / {mySub.maxScore}
                      </p>
                      {mySub.feedback && <p className="mt-1">Comentario: {mySub.feedback}</p>}
                    </div>
                  );
                })()}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTask(null)}
                    className="px-4 py-2 text-xs font-medium bg-[#F4F6F8] text-[#495057] rounded-md cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer"
                  >
                    Guardar entrega
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Quiz Player */}
      {selectedQuiz && (
        <QuizPlayerModal
          activity={selectedQuiz}
          currentUser={currentUser}
          existingSubmission={submissions.find(
            (s) =>
              s.activityId === selectedQuiz.id &&
              s.studentUsername === currentUser.username
          )}
          onSubmitQuiz={(sub) => onSaveSubmission(sub)}
          onClose={() => setSelectedQuiz(null)}
        />
      )}

      {/* Modal: Add / Edit Activity + Quiz Builder */}
      {activityModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="act-builder-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-2xl w-full p-6 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF] mb-4">
              <h2 id="act-builder-title" className="font-display text-lg font-bold text-[#1D2125]">
                {editingActivityId ? 'Editar actividad o recurso' : 'Añadir actividad o recurso'}
              </h2>
              <button
                type="button"
                aria-label="Cerrar editor"
                onClick={() => setActivityModalOpen(false)}
                className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
                {actError}
              </div>
            )}

            <form onSubmit={handleSaveActivityForm} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="act-type" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Tipo de módulo Moodle
                  </label>
                  <select
                    id="act-type"
                    value={actType}
                    onChange={(e) => {
                      const next = e.target.value as ActivityType;
                      setActType(next);
                      if (next === 'cuestionario' && actQuestions.length === 0) {
                        setActQuestions([
                          {
                            id: slugifyId('q', '1'),
                            prompt: '',
                            options: ['', '', '', ''],
                            correctIndex: 0,
                            points: 5,
                            explanation: '',
                          },
                        ]);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                  >
                    <option value="tarea">Tarea (Entrega del alumnado)</option>
                    <option value="cuestionario">Cuestionario (Autocalificable)</option>
                    <option value="recurso">Recurso / Enlace</option>
                    <option value="foro">Foro / Avisos</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="act-section" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Tema / Sección
                  </label>
                  <select
                    id="act-section"
                    value={actSectionIdx}
                    onChange={(e) => setActSectionIdx(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                  >
                    {course.sections.map((sec, idx) => (
                      <option key={idx} value={idx}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="act-title" className="block text-xs font-medium text-[#1D2125] mb-1">
                  Título
                </label>
                <input
                  id="act-title"
                  type="text"
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="Ej. Cuestionario Tema 2 · Redes"
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                />
              </div>

              <div>
                <label htmlFor="act-desc" className="block text-xs font-medium text-[#1D2125] mb-1">
                  Descripción / Instrucciones
                </label>
                <textarea
                  id="act-desc"
                  rows={2}
                  value={actInstructions}
                  onChange={(e) => setActInstructions(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                />
              </div>

              {(actType === 'tarea' || actType === 'cuestionario') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="act-due" className="block text-xs font-medium text-[#1D2125] mb-1">
                      Fecha límite
                    </label>
                    <input
                      id="act-due"
                      type="date"
                      value={actDueDate}
                      onChange={(e) => setActDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                    />
                  </div>
                  <div>
                    <label htmlFor="act-max" className="block text-xs font-medium text-[#1D2125] mb-1">
                      Puntuación máxima
                    </label>
                    <input
                      id="act-max"
                      type="number"
                      min={1}
                      max={100}
                      value={actMaxScore}
                      onChange={(e) => setActMaxScore(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                    />
                  </div>
                  {actType === 'cuestionario' && (
                    <div>
                      <label htmlFor="act-time" className="block text-xs font-medium text-[#1D2125] mb-1">
                        Tiempo (minutos)
                      </label>
                      <input
                        id="act-time"
                        type="number"
                        min={1}
                        max={180}
                        value={actTimeLimit}
                        onChange={(e) => setActTimeLimit(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                      />
                    </div>
                  )}
                </div>
              )}

              {actType === 'recurso' && (
                <div>
                  <label htmlFor="act-url" className="block text-xs font-medium text-[#1D2125] mb-1">
                    URL del recurso
                  </label>
                  <input
                    id="act-url"
                    type="url"
                    value={actResourceUrl}
                    onChange={(e) => setActResourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
              )}

              {actType === 'cuestionario' && (
                <div className="space-y-3 pt-2 border-t border-[#E9ECEF]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#1D2125]">
                      Preguntas del cuestionario ({actQuestions.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setActQuestions((prev) => [
                          ...prev,
                          {
                            id: slugifyId('q', String(prev.length + 1)),
                            prompt: '',
                            options: ['', '', '', ''],
                            correctIndex: 0,
                            points: 5,
                            explanation: '',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#E8F5EE] text-[#005C25] rounded cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir pregunta</span>
                    </button>
                  </div>

                  {actQuestions.map((q, qIdx) => (
                    <div key={q.id} className="p-3.5 border border-[#DEE2E6] rounded-md space-y-2.5 bg-[#FAFBFD]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1D2125]">
                          Pregunta {qIdx + 1}
                        </span>
                        {actQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setActQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                            }
                            className="text-xs text-[#DC2626] hover:underline cursor-pointer"
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Enunciado de la pregunta..."
                        value={q.prompt}
                        onChange={(e) =>
                          setActQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, prompt: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-3 py-1.5 text-xs border border-[#CED4DA] rounded bg-white"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`correct-${q.id}`}
                              aria-label={`Marcar opción ${oIdx + 1} como correcta`}
                              checked={q.correctIndex === oIdx}
                              onChange={() =>
                                setActQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx ? { ...item, correctIndex: oIdx } : item
                                  )
                                )
                              }
                              className="accent-[#007932]"
                            />
                            <input
                              type="text"
                              placeholder={`Opción ${String.fromCharCode(65 + oIdx)}`}
                              value={opt}
                              onChange={(e) =>
                                setActQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? {
                                          ...item,
                                          options: item.options.map((o, oi) =>
                                            oi === oIdx ? e.target.value : o
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              className="flex-1 px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium bg-[#F4F6F8] text-[#495057] rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer"
                >
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
