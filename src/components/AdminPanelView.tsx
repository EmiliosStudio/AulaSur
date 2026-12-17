import React, { useRef, useState } from 'react';
import {
  Cloud,
  Copy,
  Database,
  Download,
  RefreshCw,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Course, MoodleDatabase, MoodleUser, SyncStatus, UserRole } from '../types/moodle';
import { sanitizeDatabasePayload, slugifyId } from '../utils/moodleLogic';

interface AdminPanelViewProps {
  database: MoodleDatabase;
  currentUser: MoodleUser;
  syncStatus: SyncStatus;
  onCreateUser: (user: MoodleUser) => void;
  onUpdateUser: (user: MoodleUser) => void;
  onDeleteUser: (userId: string) => void;
  onImportDatabase: (db: MoodleDatabase) => void;
  onResetDatabase: () => void;
  onOpenCloudSync: () => void;
}

export function AdminPanelView({
  database,
  currentUser,
  syncStatus,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onImportDatabase,
  onResetDatabase,
  onOpenCloudSync,
}: AdminPanelViewProps) {
  const [tab, setTab] = useState<'users' | 'json' | 'sync'>('users');

  // Create user form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [groupLabel, setGroupLabel] = useState('4º ESO A');
  const [selectedCourses, setSelectedCourses] = useState<string[]>(() =>
    database.courses.map((c) => c.id)
  );
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // JSON tab state
  const [copiedJson, setCopiedJson] = useState(false);
  const [jsonError, setJsonError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    const cleanUsername = username.trim();
    if (cleanUsername.length < 2) {
      setFormError('El nombre de usuario debe tener al menos 2 caracteres.');
      return;
    }
    if (password.length < 4) {
      setFormError('La contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (fullName.trim().length < 2) {
      setFormError('El nombre completo es obligatorio.');
      return;
    }
    if (
      database.users.some(
        (u) => u.username.toLowerCase() === cleanUsername.toLowerCase()
      )
    ) {
      setFormError(`Ya existe una cuenta con el usuario "${cleanUsername}".`);
      return;
    }

    const now = new Date().toISOString();
    const newUser: MoodleUser = {
      id: slugifyId('user', cleanUsername),
      username: cleanUsername.slice(0, 64),
      password: password.slice(0, 128),
      fullName: fullName.trim().slice(0, 120),
      email: email.trim().slice(0, 160),
      role,
      groupLabel: groupLabel.trim().slice(0, 64),
      enrolledCourseIds: selectedCourses,
      createdAt: now,
      updatedAt: now,
    };

    onCreateUser(newUser);
    setUsername('');
    setPassword('');
    setFullName('');
    setEmail('');
    setFormSuccess(`Cuenta "${newUser.username}" creada y sincronizada.`);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(database, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moodle-centros-malaga.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(database, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setJsonError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = sanitizeDatabasePayload(JSON.parse(String(reader.result)));
        if (!parsed) {
          setJsonError('El archivo JSON no tiene el formato válido de AulaSur Moodle.');
          return;
        }
        onImportDatabase({ ...parsed, updatedAt: new Date().toISOString() });
      } catch {
        setJsonError('No se pudo leer el archivo JSON seleccionado.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleCourseCheckbox = (courseId: string) => {
    setSelectedCourses((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1D2125]">
            Administración del sitio · Moodle Centros Málaga
          </h1>
          <p className="text-sm text-[#495057]">
            Gestiona cuentas de profesorado y alumnado, exporta el JSON automático y configura la sincronización en tiempo real.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#DEE2E6] rounded-md self-start">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'users'
                ? 'bg-[#007932] text-white'
                : 'text-[#495057] hover:text-[#1D2125]'
            }`}
          >
            Usuarios ({database.users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('json')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'json'
                ? 'bg-[#007932] text-white'
                : 'text-[#495057] hover:text-[#1D2125]'
            }`}
          >
            Base de datos JSON
          </button>
          <button
            type="button"
            onClick={() => setTab('sync')}
            className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'sync'
                ? 'bg-[#007932] text-white'
                : 'text-[#495057] hover:text-[#1D2125]'
            }`}
          >
            Sincronización en vivo
          </button>
        </div>
      </div>

      {/* Tab 1: Users */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create User Card */}
          <section className="lg:col-span-5 bg-white border border-[#DEE2E6] rounded-lg p-5">
            <h2 className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2 pb-3 border-b border-[#E9ECEF] mb-4">
              <UserPlus className="w-5 h-5 text-[#007932]" aria-hidden="true" />
              <span>Crear nuevo usuario</span>
            </h2>

            {formError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
                {formError}
              </div>
            )}
            {formSuccess && (
              <div className="mb-3 p-2.5 bg-[#E8F5EE] border border-[#007932]/30 text-xs text-[#005C25] rounded">
                {formSuccess}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-user-username" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Usuario IdEA
                  </label>
                  <input
                    id="new-user-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nombre de usuario"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
                <div>
                  <label htmlFor="new-user-password" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Contraseña
                  </label>
                  <input
                    id="new-user-password"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contraseña inicial"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-user-fullname" className="block text-xs font-medium text-[#1D2125] mb-1">
                  Nombre y apellidos
                </label>
                <input
                  id="new-user-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nombre y apellidos"
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-user-role" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Rol en la plataforma
                  </label>
                  <select
                    id="new-user-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md bg-white"
                  >
                    <option value="student">Alumno / Estudiante</option>
                    <option value="teacher">Profesor / Docente</option>
                    <option value="admin">Gestor / Administrador</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-user-group" className="block text-xs font-medium text-[#1D2125] mb-1">
                    Grupo o Departamento
                  </label>
                  <input
                    id="new-user-group"
                    type="text"
                    value={groupLabel}
                    onChange={(e) => setGroupLabel(e.target.value)}
                    placeholder="4º ESO A"
                    className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-user-email" className="block text-xs font-medium text-[#1D2125] mb-1">
                  Correo electrónico (opcional)
                </label>
                <input
                  id="new-user-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@centrosmalaga.es"
                  className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#1D2125] mb-1.5">
                  Cursos matriculados
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto border border-[#E9ECEF] rounded-md p-2.5">
                  {database.courses.length === 0 ? (
                    <p className="text-xs text-[#6C757D]">Todavía no hay cursos creados.</p>
                  ) : (
                    database.courses.map((c: Course) => (
                      <label key={c.id} className="flex items-center gap-2 text-xs text-[#1D2125] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCourses.includes(c.id)}
                          onChange={() => toggleCourseCheckbox(c.id)}
                          className="accent-[#007932]"
                        />
                        <span className="truncate">
                          {c.shortName} · {c.title}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#007932] hover:bg-[#005C25] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
              >
                Crear usuario
              </button>
            </form>
          </section>

          {/* Users Directory */}
          <section className="lg:col-span-7 bg-white border border-[#DEE2E6] rounded-lg p-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF] mb-4">
              <h2 className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#007932]" aria-hidden="true" />
                <span>Cuentas registradas</span>
              </h2>
              <span className="text-xs text-[#6C757D] tabular-nums">
                {database.users.length} usuarios
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DEE2E6] text-xs text-[#495057]">
                    <th className="py-2.5 px-2.5 font-semibold">Usuario</th>
                    <th className="py-2.5 px-2.5 font-semibold">Contraseña</th>
                    <th className="py-2.5 px-2.5 font-semibold">Nombre</th>
                    <th className="py-2.5 px-2.5 font-semibold">Rol</th>
                    <th className="py-2.5 px-2.5 font-semibold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {database.users.map((u) => {
                    const isSelf = u.id === currentUser.id || u.username === 'Emilios.Studio';
                    return (
                      <tr key={u.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-2.5 px-2.5 font-mono text-xs font-semibold text-[#1D2125]">
                          {u.username}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-xs text-[#495057]">
                          {u.password}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-[#1D2125]">
                          <div>{u.fullName}</div>
                          {u.groupLabel && (
                            <div className="text-[11px] text-[#6C757D]">{u.groupLabel}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs">
                          <select
                            aria-label={`Cambiar rol de ${u.username}`}
                            disabled={u.username === 'Emilios.Studio'}
                            value={u.role}
                            onChange={(e) =>
                              onUpdateUser({
                                ...u,
                                role: e.target.value as UserRole,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className="px-2 py-1 text-xs border border-[#CED4DA] rounded bg-white disabled:opacity-60"
                          >
                            <option value="student">Alumnado</option>
                            <option value="teacher">Profesorado</option>
                            <option value="admin">Gestor</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {!isSelf ? (
                            <button
                              type="button"
                              aria-label={`Eliminar usuario ${u.username}`}
                              onClick={() => onDeleteUser(u.id)}
                              className="p-1.5 rounded border border-[#CED4DA] text-[#DC2626] hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#6C757D]">Principal</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Auto-generated JSON */}
      {tab === 'json' && (
        <section className="bg-white border border-[#DEE2E6] rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E9ECEF]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
                <Database className="w-5 h-5 text-[#007932]" aria-hidden="true" />
                <span>Base de datos JSON generada automáticamente</span>
              </h2>
              <p className="text-xs text-[#495057]">
                Contiene en vivo usuarios, contraseñas, cursos, tareas, cuestionarios, entregas y avisos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar .JSON</span>
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CED4DA] rounded-md text-[#1D2125] hover:bg-[#F4F6F8] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedJson ? 'Copiado' : 'Copiar JSON'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CED4DA] rounded-md text-[#1D2125] hover:bg-[#F4F6F8] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar .JSON</span>
              </button>
              <button
                type="button"
                onClick={onResetDatabase}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-red-200 text-[#DC2626] rounded-md hover:bg-red-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restaurar inicial</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          {jsonError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
              {jsonError}
            </div>
          )}

          <pre className="p-4 bg-[#0F172A] text-emerald-200 text-xs font-mono rounded-lg overflow-auto max-h-[480px]">
            {JSON.stringify(database, null, 2)}
          </pre>
        </section>
      )}

      {/* Tab 3: Real-Time Sync Status & GitHub Pages Guide */}
      {tab === 'sync' && (
        <section className="bg-white border border-[#DEE2E6] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E9ECEF]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[#007932]" aria-hidden="true" />
                <span>Motor de sincronización en tiempo real</span>
              </h2>
              <p className="text-xs text-[#495057]">
                Funciona en VSCode Live Server, servidor Node local y GitHub Pages mediante Firebase Firestore.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCloudSync}
              className="px-4 py-2 bg-[#007932] hover:bg-[#005C25] text-white text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap"
            >
              Configurar nube (GitHub Pages)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 border border-[#DEE2E6] rounded-lg">
              <p className="text-xs font-semibold text-[#6C757D]">Pestañas y navegador local</p>
              <p className="text-base font-bold text-[#007932] mt-1">Activo (BroadcastChannel)</p>
              <p className="text-xs text-[#495057] mt-1">
                Guardado automático en localStorage y sincronización instantánea entre pestañas del mismo PC.
              </p>
            </div>

            <div className="p-4 border border-[#DEE2E6] rounded-lg">
              <p className="text-xs font-semibold text-[#6C757D]">Servidor JSON local (SSE)</p>
              <p
                className={`text-base font-bold mt-1 ${
                  syncStatus.serverConnected ? 'text-[#007932]' : 'text-[#495057]'
                }`}
              >
                {syncStatus.serverConnected ? 'Conectado (moodle-centros-data.json)' : 'Modo estático (GitHub Pages / Live Server)'}
              </p>
              <p className="text-xs text-[#495057] mt-1">
                Cuando ejecutas con Node/Express guarda automáticamente un archivo JSON en disco y emite eventos en vivo.
              </p>
            </div>

            <div className="p-4 border border-[#DEE2E6] rounded-lg">
              <p className="text-xs font-semibold text-[#6C757D]">Nube global (Firebase Firestore)</p>
              <p
                className={`text-base font-bold mt-1 ${
                  syncStatus.cloudConnected ? 'text-[#007932]' : 'text-[#B45309]'
                }`}
              >
                {syncStatus.cloudConnected
                  ? `Conectado (${syncStatus.cloudWorkspaceId})`
                  : 'Pendiente de conectar'}
              </p>
              <p className="text-xs text-[#495057] mt-1">
                Conecta tu cuenta Google para sincronizar cambios en tiempo real entre distintos PCs incluso en GitHub Pages.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
