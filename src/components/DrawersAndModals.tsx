import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  MessageSquare,
  Send,
  User as UserIcon,
  Video,
  X,
} from 'lucide-react';
import type { Activity, Course, Message, MoodleUser, SyncStatus } from '../types/moodle';
import { slugifyId } from '../utils/moodleLogic';

/* --- Notifications Drawer --- */
export function NotificationsDrawer({
  open,
  onClose,
  activities,
  courses,
  messages,
  onOpenCourse,
}: {
  open: boolean;
  onClose: () => void;
  activities: Activity[];
  courses: Course[];
  messages: Message[];
  onOpenCourse: (courseId: string, activityId?: string) => void;
}) {
  if (!open) return null;
  const courseMap = new Map(courses.map((c) => [c.id, c]));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notificaciones"
      className="fixed inset-0 z-50 bg-black/35 flex justify-end"
    >
      <div className="bg-white w-full max-w-md h-full border-l border-[#DEE2E6] flex flex-col">
        <div className="px-5 py-4 border-b border-[#DEE2E6] flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#1D2125] flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#007932]" />
            <span>Notificaciones del aula</span>
          </h2>
          <button
            type="button"
            aria-label="Cerrar notificaciones"
            onClick={onClose}
            className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E9ECEF] p-4">
          {messages.length === 0 && activities.length === 0 && (
            <p className="text-xs text-[#6C757D] py-6 text-center">
              No hay notificaciones pendientes.
            </p>
          )}
          {messages.slice(0, 5).map((m) => (
            <div key={m.id} className="py-3">
              <p className="text-xs font-bold text-[#1D2125]">{m.subject}</p>
              <p className="text-xs text-[#495057] mt-0.5 line-clamp-2">{m.body}</p>
              <p className="text-[11px] text-[#6C757D] mt-1">
                {m.senderFullName} · {new Date(m.createdAt).toLocaleDateString('es-ES')}
              </p>
            </div>
          ))}
          {activities.slice(0, 6).map((act) => {
            const c = courseMap.get(act.courseId);
            if (!c) return null;
            return (
              <div key={act.id} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1D2125] truncate">{act.title}</p>
                  <p className="text-[11px] text-[#6C757D]">
                    {c.shortName} · {act.dueDate || 'Disponible'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCourse(c.id, act.id);
                  }}
                  className="text-xs font-medium text-[#007932] hover:underline shrink-0 cursor-pointer"
                >
                  Abrir
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* --- Messages Drawer --- */
export function MessagesDrawer({
  open,
  onClose,
  currentUser,
  users,
  messages,
  onSendMessage,
}: {
  open: boolean;
  onClose: () => void;
  currentUser: MoodleUser;
  users: MoodleUser[];
  messages: Message[];
  onSendMessage: (msg: Message) => void;
}) {
  const [recipient, setRecipient] = useState(
    () => users.find((u) => u.username !== currentUser.username)?.username || ''
  );
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  if (!open) return null;

  const relevantMessages = messages
    .filter(
      (m) =>
        m.channel === 'announcement' ||
        m.senderUsername === currentUser.username ||
        m.recipientUsername === currentUser.username
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    onSendMessage({
      id: slugifyId('msg', currentUser.username),
      channel: recipient ? 'direct' : 'announcement',
      senderUsername: currentUser.username,
      senderFullName: currentUser.fullName,
      recipientUsername: recipient || undefined,
      subject: subject.trim() || (recipient ? 'Mensaje directo' : 'Aviso general'),
      body: body.trim().slice(0, 2000),
      createdAt: new Date().toISOString(),
    });
    setSubject('');
    setBody('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mensajería Moodle"
      className="fixed inset-0 z-50 bg-black/35 flex justify-end"
    >
      <div className="bg-white w-full max-w-md h-full border-l border-[#DEE2E6] flex flex-col">
        <div className="px-5 py-4 border-b border-[#DEE2E6] flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#1D2125] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#007932]" />
            <span>Mensajería y avisos</span>
          </h2>
          <button
            type="button"
            aria-label="Cerrar mensajería"
            onClick={onClose}
            className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {relevantMessages.length === 0 ? (
            <p className="text-xs text-[#6C757D]">Aún no tienes mensajes en tu bandeja.</p>
          ) : (
            relevantMessages.map((m) => (
              <div key={m.id} className="p-3 border border-[#E9ECEF] rounded-lg bg-[#FAFBFD]">
                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                  <span className="font-bold text-[#1D2125]">{m.senderFullName}</span>
                  <span className="text-[11px] text-[#6C757D]">
                    {m.channel === 'announcement' ? 'Aviso' : `Para: ${m.recipientUsername}`}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#007932]">{m.subject}</p>
                <p className="text-xs text-[#343A40] mt-1 whitespace-pre-line">{m.body}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSend} className="p-4 border-t border-[#DEE2E6] bg-[#FAFBFD] space-y-2.5">
          <div>
            <label htmlFor="msg-recipient" className="block text-[11px] font-semibold text-[#495057] mb-1">
              Destinatario
            </label>
            <select
              id="msg-recipient"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded bg-white"
            >
              <option value="">Todos (Punto de encuentro general)</option>
              {users
                .filter((u) => u.username !== currentUser.username)
                .map((u) => (
                  <option key={u.id} value={u.username}>
                    {u.fullName} ({u.username})
                  </option>
                ))}
            </select>
          </div>
          <input
            type="text"
            aria-label="Asunto del mensaje"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Asunto..."
            className="w-full px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded bg-white"
          />
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Contenido del mensaje"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escribe tu mensaje..."
              className="flex-1 px-2.5 py-1.5 text-xs border border-[#CED4DA] rounded bg-white"
            />
            <button
              type="submit"
              aria-label="Enviar mensaje"
              className="px-3 py-1.5 bg-[#007932] hover:bg-[#005C25] text-white rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --- Cloud Sync Modal (Firebase Firestore + GitHub Pages) --- */
export function CloudSyncModal({
  open,
  onClose,
  syncStatus,
  workspaceId,
  joinCode,
  onConnectCloud,
  onDisconnectCloud,
  onForcePushCloud,
  errorText,
}: {
  open: boolean;
  onClose: () => void;
  syncStatus: SyncStatus;
  workspaceId: string;
  joinCode: string;
  onConnectCloud: (workspaceId: string, joinCode: string) => void;
  onDisconnectCloud: () => void;
  onForcePushCloud: () => void;
  errorText: string;
}) {
  const [wsInput, setWsInput] = useState(workspaceId);
  const [codeInput, setCodeInput] = useState(joinCode);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-sync-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF]">
          <h2 id="cloud-sync-title" className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#007932]" />
            <span>Sincronización en tiempo real (Multi-PC / GitHub Pages)</span>
          </h2>
          <button
            type="button"
            aria-label="Cerrar sincronización"
            onClick={onClose}
            className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#495057] leading-relaxed">
          Conecta este equipo a <strong>Firebase Firestore</strong> con el mismo código de centro en tus ordenadores (ya sea en GitHub Pages o en Live Server). Todos los cambios en usuarios, tareas, cuestionarios y notas se sincronizarán al instante.
        </p>

        {errorText && (
          <div className="p-2.5 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
            {errorText}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label htmlFor="cloud-ws-id" className="block text-xs font-medium text-[#1D2125] mb-1">
              Identificador del Centro (Workspace ID)
            </label>
            <input
              id="cloud-ws-id"
              type="text"
              value={wsInput}
              onChange={(e) => setWsInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#CED4DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="cloud-join-code" className="block text-xs font-medium text-[#1D2125] mb-1">
              Código de acceso del centro
            </label>
            <input
              id="cloud-join-code"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#CED4DA] rounded-md"
            />
          </div>
        </div>

        {syncStatus.cloudConnected ? (
          <div className="p-3 bg-[#E8F5EE] border border-[#007932]/30 rounded-md text-xs text-[#005C25] space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Sincronización en la nube activa ({syncStatus.cloudEmail})
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onForcePushCloud}
                className="px-3 py-1.5 bg-[#007932] text-white font-semibold rounded cursor-pointer"
              >
                Subir estado actual a la nube
              </button>
              <button
                type="button"
                onClick={onDisconnectCloud}
                className="px-3 py-1.5 bg-white border border-[#CED4DA] text-[#1D2125] font-medium rounded cursor-pointer"
              >
                Desconectar nube
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onConnectCloud(wsInput.trim(), codeInput.trim())}
            className="w-full py-2.5 px-4 bg-[#007932] hover:bg-[#005C25] text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Conectar PC a la nube con Google
          </button>
        )}
      </div>
    </div>
  );
}

/* --- Profile Modal --- */
export function ProfileModal({
  open,
  onClose,
  currentUser,
  onUpdateProfile,
}: {
  open: boolean;
  onClose: () => void;
  currentUser: MoodleUser;
  onUpdateProfile: (updated: MoodleUser) => void;
}) {
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [groupLabel, setGroupLabel] = useState(currentUser.groupLabel || '');
  const [password, setPassword] = useState(currentUser.password);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || password.length < 4) return;
    onUpdateProfile({
      ...currentUser,
      fullName: fullName.trim().slice(0, 120),
      groupLabel: groupLabel.trim().slice(0, 64),
      password: password.slice(0, 128),
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-md w-full p-6">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF] mb-4">
          <h2 id="profile-modal-title" className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-[#007932]" />
            <span>Perfil y preferencias</span>
          </h2>
          <button
            type="button"
            aria-label="Cerrar perfil"
            onClick={onClose}
            className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#6C757D] mb-1">Usuario IdEA</label>
            <input
              type="text"
              disabled
              value={currentUser.username}
              className="w-full px-3 py-2 text-sm font-mono bg-[#F4F6F8] border border-[#DEE2E6] rounded-md text-[#495057]"
            />
          </div>
          <div>
            <label htmlFor="prof-fullname" className="block text-xs font-medium text-[#1D2125] mb-1">
              Nombre completo
            </label>
            <input
              id="prof-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="prof-group" className="block text-xs font-medium text-[#1D2125] mb-1">
              Grupo / Departamento
            </label>
            <input
              id="prof-group"
              type="text"
              value={groupLabel}
              onChange={(e) => setGroupLabel(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CED4DA] rounded-md"
            />
          </div>
          <div>
            <label htmlFor="prof-pass" className="block text-xs font-medium text-[#1D2125] mb-1">
              Contraseña
            </label>
            <input
              id="prof-pass"
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-[#CED4DA] rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium bg-[#F4F6F8] text-[#495057] rounded-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md cursor-pointer"
            >
              Guardar perfil
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* --- Video Conference Room Modal (Sala de videoconferencias Webex/Jitsi) --- */
export function VideoRoomModal({
  open,
  onClose,
  centerName,
  currentUser,
}: {
  open: boolean;
  onClose: () => void;
  centerName: string;
  currentUser: MoodleUser;
}) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const roomCode = `AulaSur-Malaga-${centerName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)}`;
  const jitsiUrl = `https://meet.jit.si/${roomCode}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(jitsiUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#DEE2E6] rounded-lg max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9ECEF]">
          <h2 id="video-modal-title" className="font-display text-lg font-bold text-[#1D2125] flex items-center gap-2">
            <Video className="w-5 h-5 text-[#007932]" />
            <span>Sala de videoconferencias</span>
          </h2>
          <button
            type="button"
            aria-label="Cerrar sala"
            onClick={onClose}
            className="p-1 text-[#6C757D] hover:text-[#1D2125] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#495057] leading-relaxed">
          Conéctate en directo con el profesorado y alumnado de <strong>{centerName}</strong> mediante sala gratuita de Jitsi Meet (equivalente libre a Webex en Moodle Centros).
        </p>

        <div className="p-3 bg-[#F4F6F8] border border-[#DEE2E6] rounded text-xs font-mono text-[#1D2125] break-all">
          {jitsiUrl}
        </div>

        <p className="text-xs text-[#6C757D]">
          Participante actual: <span className="font-semibold text-[#1D2125]">{currentUser.fullName}</span>
        </p>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#CED4DA] rounded-md text-[#1D2125] hover:bg-[#F4F6F8] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
          </button>
          <a
            href={jitsiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#007932] hover:bg-[#005C25] text-white rounded-md"
          >
            <span>Entrar a la videollamada</span>
          </a>
        </div>
      </div>
    </div>
  );
}
