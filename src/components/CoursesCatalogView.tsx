import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, X } from 'lucide-react';
import type { Activity, BannerKey, Course, MoodleUser, Submission } from '../types/moodle';
import { calculateCourseProgress, getVisibleCoursesForUser, slugifyId } from '../utils/moodleLogic';
import { CourseBannerImage } from './MoodleIcons';

interface CoursesCatalogViewProps {
  currentUser: MoodleUser;
  courses: Course[];
  activities: Activity[];
  submissions: Submission[];
  onOpenCourse: (courseId: string) => void;
  onCreateCourse: (course: Course) => void;
}

export function CoursesCatalogView({
  currentUser,
  courses,
  activities,
  submissions,
  onOpenCourse,
  onCreateCourse,
}: CoursesCatalogViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [shortName, setShortName] = useState('');
  const [category, setCategory] = useState('Ciencias y Matemáticas');
  const [description, setDescription] = useState('');
  const [bannerKey, setBannerKey] = useState<BannerKey>('mates');
  const [formError, setFormError] = useState('');

  const isStaff = currentUser.role === 'admin' || currentUser.role === 'teacher';
  const visibleCourses = useMemo(
    () => getVisibleCoursesForUser(courses, currentUser),
    [courses, currentUser]
  );

  const categories = useMemo(() => {
    const set = new Set(visibleCourses.map((c) => c.category));
    return ['Todas', ...Array.from(set)];
  }, [visibleCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleCourses.filter((c) => {
      const catOk = selectedCategory === 'Todas' || c.category === selectedCategory;
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [visibleCourses, search, selectedCategory]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (title.trim().length < 2 || shortName.trim().length < 2) {
      setFormError('El nombre completo y el código corto del curso son obligatorios.');
      return;
    }
    const now = new Date().toISOString();
    const newCourse: Course = {
      id: slugifyId('course', shortName),
      shortName: shortName.trim().toUpperCase().slice(0, 40),
      title: title.trim().slice(0, 140),
      category: category.trim() || 'General',
      description: description.trim().slice(0, 1200),
      bannerKey,
      teacherUsername: currentUser.username,
      sections: ['Tema 0 · Punto de encuentro y avisos', 'Tema 1 · Contenidos iniciales'],
      visible: true,
      createdAt: now,
      updatedAt: now,
    };
    onCreateCourse(newCourse);
    setTitle('');
    setShortName('');
    setDescription('');
    setShowCreateModal(false);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1D2125]">Mis cursos</h1>
          <p className="text-sm text-[#495057]">
            Aulas virtuales disponibles en Moodle Centros Málaga
          </p>
        </div>
        {isStaff && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#007932] hover:bg-[#005C25] text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Crear nuevo curso</span>
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-[#DEE2E6] rounded-lg p-4 mb-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#007932] text-white'
                  : 'bg-[#F4F6F8] text-[#495057] hover:text-[#1D2125]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-[#6C757D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Filtrar cursos"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nombre o código..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#CED4DA] rounded-md focus:outline-none focus:ring-2 focus:ring-[#007932]/30 focus:border-[#007932]"
          />
        </div>
      </div>

      {/* Courses Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DEE2E6] rounded-lg p-12 text-center">
          <p className="text-sm text-[#495057] mb-3">
            No hay cursos que coincidan con tu búsqueda.
          </p>
          {isStaff && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-[#007932] text-white text-sm font-medium rounded-md cursor-pointer"
            >
              Crear primer curso
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((course) => {
            const count = activities.filter((a) => a.courseId === course.id).length;
            const progress = calculateCourseProgress(
              activities,
              submissions,
              course.id,
              currentUser.username
            );
            return (
              <article
                key={course.id}
                className="bg-white border border-[#DEE2E6] rounded-lg overflow-hidden flex flex-col justify-between hover:border-[#007932]/60 transition-colors"
              >
                <div>
                  <CourseBannerImage
                    bannerKey={course.bannerKey}
                    alt={course.title}
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-5">
                    <p className="text-xs text-[#6C757D] mb-1">
                      <span>{course.shortName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{course.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">
                        {count} {count === 1 ? 'elemento' : 'elementos'}
                      </span>
                    </p>
                    <h2 className="font-display text-lg font-bold text-[#1D2125] mb-2">
                      {course.title}
                    </h2>
                    <p className="text-xs text-[#495057] line-clamp-3">
                      {course.description || 'Aula virtual disponible para el curso escolar.'}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-3 border-t border-[#F1F3F5] space-y-3">
                  {!isStaff && (
                    <div className="flex items-center justify-between text-xs text-[#495057]">
                      <span>Progreso del curso</span>
                      <span className="font-semibold tabular-nums">{progress.percentage}%</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenCourse(course.id)}
                    className="w-full py-2 px-4 bg-[#007932] hover:bg-[#005C25] text-white text-xs font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Acceder al aula</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Course Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-course-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF] mb-4">
              <h2 id="create-course-title" className="font-display text-lg font-bold text-[#1D2125]">
                Crear nuevo curso en Moodle Centros
              </h2>
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="course-title" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Nombre completo de la asignatura
                  </label>
                  <input
                    id="course-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Física y Química · 4º ESO"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="course-short" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Código corto
                  </label>
                  <input
                    id="course-short"
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="FYQ-4ESO"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="course-cat" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Categoría
                  </label>
                  <input
                    id="course-cat"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="course-banner" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Portada visual
                  </label>
                  <select
                    id="course-banner"
                    value={bannerKey}
                    onChange={(e) => setBannerKey(e.target.value as BannerKey)}
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                  >
                    <option value="mates">Ciencias / Matemáticas</option>
                    <option value="lengua">Humanidades / Lengua</option>
                    <option value="tecnologia">Tecnología / Informática</option>
                    <option value="general">Campus Málaga General</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="course-desc" className="block text-xs font-medium text-[#1D2125] mb-1">
                  Descripción del aula
                </label>
                <textarea
                  id="course-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Resumen del temario y criterios de evaluación..."
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#495057] bg-[#F4F6F8] hover:bg-[#E9ECEF] rounded-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#007932] hover:bg-[#005C25] rounded-md cursor-pointer"
                >
                  Guardar y crear curso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
