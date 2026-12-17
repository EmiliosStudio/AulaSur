import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogleCloud, signOutGoogleCloud } from './firebase';
import { INITIAL_MOODLE_DATABASE } from './data/seedData';
import type {
  Activity,
  Course,
  Message,
  MoodleDatabase,
  MoodleUser,
  Submission,
  SyncStatus,
} from './types/moodle';
import { authenticateUser, mergeDatabases, sanitizeDatabasePayload } from './utils/moodleLogic';
import {
  CLIENT_ID,
  checkExpressServerAvailable,
  createBroadcastSync,
  deleteFirestoreDoc,
  ensureFirestoreWorkspace,
  getSavedWorkspaceConfig,
  loadLocalDatabase,
  pushDatabaseToFirestore,
  pushToExpressServer,
  saveLocalDatabase,
  saveWorkspaceConfig,
  subscribeFirestoreWorkspace,
} from './services/syncEngine';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { TopNavbar, type MainViewTab } from './components/TopNavbar';
import { DashboardView } from './components/DashboardView';
import { CoursesCatalogView } from './components/CoursesCatalogView';
import { CalendarView } from './components/CalendarView';
import { CourseDetailView } from './components/CourseDetailView';
import { AdminPanelView } from './components/AdminPanelView';
import {
  CloudSyncModal,
  MessagesDrawer,
  NotificationsDrawer,
  ProfileModal,
  VideoRoomModal,
} from './components/DrawersAndModals';

const SESSION_USER_KEY = 'aulasur_session_user_id_v1';

function MoodleApp() {
  const [database, setDatabase] = useState<MoodleDatabase>(() => loadLocalDatabase());
  const dbRef = useRef<MoodleDatabase>(database);
  dbRef.current = database;

  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    sessionStorage.getItem(SESSION_USER_KEY)
  );
  const [activeTab, setActiveTab] = useState<MainViewTab>('dashboard');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | undefined>(undefined);
  const [editMode, setEditMode] = useState(false);

  // Modals & drawers
  const [notifOpen, setNotifOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [cloudError, setCloudError] = useState('');

  // Firebase Auth & Sync Status
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceConfig, setWorkspaceConfig] = useState(() => getSavedWorkspaceConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    localSavedAt: new Date().toISOString(),
    serverConnected: false,
    cloudConnected: false,
    cloudWorkspaceId: null,
    cloudEmail: null,
    lastSyncSource: 'local',
  });

  const broadcastRef = useRef<ReturnType<typeof createBroadcastSync> | null>(null);
  const serverAvailableRef = useRef(false);

  // Subscribe to BroadcastChannel + localStorage + optional Express SSE
  useEffect(() => {
    const bc = createBroadcastSync((incomingDb) => {
      const merged = mergeDatabases(dbRef.current, incomingDb);
      saveLocalDatabase(merged);
      setDatabase(merged);
      setSyncStatus((prev) => ({
        ...prev,
        localSavedAt: new Date().toISOString(),
        lastSyncSource: 'broadcast',
      }));
    });
    broadcastRef.current = bc;

    let es: EventSource | null = null;
    let cancelled = false;

    checkExpressServerAvailable().then((available) => {
      if (cancelled || !available) return;
      serverAvailableRef.current = true;
      setSyncStatus((prev) => ({ ...prev, serverConnected: true }));

      fetch('./api/state')
        .then((r) => (r.ok ? r.json() : null))
        .then((remote) => {
          const parsed = sanitizeDatabasePayload(remote);
          if (parsed && !cancelled) {
            const merged = mergeDatabases(dbRef.current, parsed);
            saveLocalDatabase(merged);
            setDatabase(merged);
          }
        })
        .catch(() => {});

      es = new EventSource('./api/events');
      es.addEventListener('sync', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as {
            db?: unknown;
            originClientId?: string;
          };
          if (payload.originClientId === CLIENT_ID) return;
          const parsed = sanitizeDatabasePayload(payload.db);
          if (parsed) {
            const merged = mergeDatabases(dbRef.current, parsed);
            saveLocalDatabase(merged);
            setDatabase(merged);
            setSyncStatus((prev) => ({
              ...prev,
              localSavedAt: new Date().toISOString(),
              lastSyncSource: 'server',
            }));
          }
        } catch {
          // ignore malformed SSE event
        }
      });
    });

    return () => {
      cancelled = true;
      bc.close();
      es?.close();
    };
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Subscribe to Firestore Workspace real-time updates ONLY when authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setSyncStatus((prev) => ({
        ...prev,
        cloudConnected: false,
        cloudWorkspaceId: null,
        cloudEmail: null,
      }));
      return;
    }

    let unsubFirestore: (() => void) | undefined;
    let active = true;

    ensureFirestoreWorkspace(
      firebaseUser,
      workspaceConfig.workspaceId,
      workspaceConfig.joinCode,
      dbRef.current.centerName
    )
      .then(() => {
        if (!active) return;
        setSyncStatus((prev) => ({
          ...prev,
          cloudConnected: true,
          cloudWorkspaceId: workspaceConfig.workspaceId,
          cloudEmail: firebaseUser.email,
        }));
        unsubFirestore = subscribeFirestoreWorkspace(
          workspaceConfig.workspaceId,
          () => dbRef.current,
          (merged) => {
            saveLocalDatabase(merged);
            setDatabase(merged);
            setSyncStatus((prev) => ({
              ...prev,
              localSavedAt: new Date().toISOString(),
              lastSyncSource: 'firebase',
            }));
          }
        );
      })
      .catch((err) => {
        setCloudError(err instanceof Error ? err.message : 'Error conectando a Firestore.');
      });

    return () => {
      active = false;
      unsubFirestore?.();
    };
  }, [authReady, firebaseUser, workspaceConfig]);

  // Unified persist helper
  const commitDatabase = useCallback(
    (updater: (prev: MoodleDatabase) => MoodleDatabase, replace = false) => {
      const next = updater(dbRef.current);
      const stamped: MoodleDatabase = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      dbRef.current = stamped;
      setDatabase(stamped);
      saveLocalDatabase(stamped);
      broadcastRef.current?.publish(stamped);

      if (serverAvailableRef.current) {
        pushToExpressServer(stamped, replace).catch(() => {});
      }
      if (firebaseUser) {
        pushDatabaseToFirestore(
          firebaseUser,
          workspaceConfig.workspaceId,
          stamped
        ).catch(() => {});
      }
      setSyncStatus((prev) => ({
        ...prev,
        localSavedAt: stamped.updatedAt,
      }));
    },
    [firebaseUser, workspaceConfig.workspaceId]
  );

  const currentUser =
    database.users.find((u) => u.id === sessionUserId) || null;

  const handleLogin = (username: string, password: string): boolean => {
    const found = authenticateUser(database.users, username, password);
    if (!found) return false;
    sessionStorage.setItem(SESSION_USER_KEY, found.id);
    setSessionUserId(found.id);
    setActiveTab('dashboard');
    setEditMode(false);
    return true;
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_USER_KEY);
    setSessionUserId(null);
    setSelectedCourseId(null);
    setEditMode(false);
  };

  const handleOpenCourse = (courseId: string, activityId?: string) => {
    setSelectedCourseId(courseId);
    setSelectedActivityId(activityId);
    setActiveTab('course-detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleConnectCloud = async (wsId: string, code: string) => {
    setCloudError('');
    if (!wsId || !code) {
      setCloudError('Introduce el identificador del centro y el código de acceso.');
      return;
    }
    try {
      saveWorkspaceConfig(wsId, code);
      setWorkspaceConfig({ workspaceId: wsId, joinCode: code });
      if (!auth.currentUser) {
        await signInWithGoogleCloud();
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'No se pudo iniciar sesión en Google.');
    }
  };

  const handleDisconnectCloud = async () => {
    await signOutGoogleCloud();
    setCloudModalOpen(false);
  };

  const handleForcePushCloud = async () => {
    if (!firebaseUser) return;
    setCloudError('');
    try {
      await pushDatabaseToFirestore(
        firebaseUser,
        workspaceConfig.workspaceId,
        dbRef.current
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Error subiendo a Firestore.');
    }
  };

  const selectedCourse = selectedCourseId
    ? database.courses.find((c) => c.id === selectedCourseId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#1D2125] flex flex-col">
      {!currentUser ? (
        <LoginView
          centerName={database.centerName}
          province={database.province}
          onLogin={handleLogin}
          onOpenCloudSync={() => setCloudModalOpen(true)}
          cloudConnected={syncStatus.cloudConnected}
        />
      ) : (
        <>
          <TopNavbar
            currentUser={currentUser}
            activeTab={activeTab}
            onNavigate={(tab) => {
              setActiveTab(tab);
              if (tab !== 'course-detail') {
                setSelectedCourseId(null);
                setSelectedActivityId(undefined);
              }
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            editMode={editMode}
            onToggleEditMode={() => setEditMode((e) => !e)}
            unreadNotifications={database.activities.length}
            unreadMessages={database.messages.length}
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenMessages={() => setMessagesOpen(true)}
            onOpenCloudSync={() => setCloudModalOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            onLogout={handleLogout}
            cloudConnected={syncStatus.cloudConnected}
          />

          <main className="flex-1">
            {activeTab === 'dashboard' && (
              <DashboardView
                centerName={database.centerName}
                currentUser={currentUser}
                users={database.users}
                courses={database.courses}
                activities={database.activities}
                submissions={database.submissions}
                messages={database.messages}
                onOpenCourse={handleOpenCourse}
                onOpenCalendar={() => setActiveTab('calendar')}
                onOpenMessages={() => setMessagesOpen(true)}
                onOpenVideoRoom={() => setVideoOpen(true)}
              />
            )}

            {activeTab === 'courses' && (
              <CoursesCatalogView
                currentUser={currentUser}
                courses={database.courses}
                activities={database.activities}
                submissions={database.submissions}
                onOpenCourse={(id) => handleOpenCourse(id)}
                onCreateCourse={(course: Course) =>
                  commitDatabase((prev) => ({
                    ...prev,
                    courses: [...prev.courses, course],
                  }))
                }
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                currentUser={currentUser}
                courses={database.courses}
                activities={database.activities}
                onOpenCourse={handleOpenCourse}
              />
            )}

            {activeTab === 'course-detail' && selectedCourse && (
              <CourseDetailView
                course={selectedCourse}
                currentUser={currentUser}
                users={database.users}
                activities={database.activities}
                submissions={database.submissions}
                messages={database.messages}
                editMode={editMode}
                initialActivityId={selectedActivityId}
                onBack={() => setActiveTab('dashboard')}
                onToggleEditMode={() => setEditMode((e) => !e)}
                onUpdateCourse={(updated) =>
                  commitDatabase((prev) => ({
                    ...prev,
                    courses: prev.courses.map((c) => (c.id === updated.id ? updated : c)),
                  }))
                }
                onSaveActivity={(activity: Activity) =>
                  commitDatabase((prev) => {
                    const exists = prev.activities.some((a) => a.id === activity.id);
                    return {
                      ...prev,
                      activities: exists
                        ? prev.activities.map((a) => (a.id === activity.id ? activity : a))
                        : [...prev.activities, activity],
                    };
                  })
                }
                onDeleteActivity={(activityId) => {
                  commitDatabase((prev) => ({
                    ...prev,
                    activities: prev.activities.filter((a) => a.id !== activityId),
                  }));
                  if (firebaseUser) {
                    deleteFirestoreDoc(
                      workspaceConfig.workspaceId,
                      'activities',
                      activityId
                    ).catch(() => {});
                  }
                }}
                onSaveSubmission={(submission: Submission) =>
                  commitDatabase((prev) => {
                    const exists = prev.submissions.some((s) => s.id === submission.id);
                    return {
                      ...prev,
                      submissions: exists
                        ? prev.submissions.map((s) => (s.id === submission.id ? submission : s))
                        : [...prev.submissions, submission],
                    };
                  })
                }
                onToggleEnrollment={(userId, courseId) =>
                  commitDatabase((prev) => ({
                    ...prev,
                    users: prev.users.map((u) => {
                      if (u.id !== userId) return u;
                      const enrolled = u.enrolledCourseIds.includes(courseId);
                      return {
                        ...u,
                        enrolledCourseIds: enrolled
                          ? u.enrolledCourseIds.filter((id) => id !== courseId)
                          : [...u.enrolledCourseIds, courseId],
                        updatedAt: new Date().toISOString(),
                      };
                    }),
                  }))
                }
                onPostAnnouncement={(msg: Message) =>
                  commitDatabase((prev) => ({
                    ...prev,
                    messages: [msg, ...prev.messages],
                  }))
                }
                onOpenVideoRoom={() => setVideoOpen(true)}
              />
            )}

            {activeTab === 'admin' &&
              (currentUser.role === 'admin' || currentUser.role === 'teacher') && (
                <AdminPanelView
                  database={database}
                  currentUser={currentUser}
                  syncStatus={syncStatus}
                  onCreateUser={(user: MoodleUser) =>
                    commitDatabase((prev) => ({
                      ...prev,
                      users: [...prev.users, user],
                    }))
                  }
                  onUpdateUser={(user: MoodleUser) =>
                    commitDatabase((prev) => ({
                      ...prev,
                      users: prev.users.map((u) => (u.id === user.id ? user : u)),
                    }))
                  }
                  onDeleteUser={(userId: string) => {
                    commitDatabase((prev) => ({
                      ...prev,
                      users: prev.users.filter((u) => u.id !== userId),
                    }));
                    if (firebaseUser) {
                      deleteFirestoreDoc(
                        workspaceConfig.workspaceId,
                        'users',
                        userId
                      ).catch(() => {});
                    }
                  }}
                  onImportDatabase={(imported) => commitDatabase(() => imported, true)}
                  onResetDatabase={() =>
                    commitDatabase(() => structuredClone(INITIAL_MOODLE_DATABASE), true)
                  }
                  onOpenCloudSync={() => setCloudModalOpen(true)}
                />
              )}
          </main>

          <footer className="bg-white border-t border-[#DEE2E6] py-3 px-6 text-xs text-[#6C757D] flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              AulaSur · {database.centerName}
            </span>
            <span>
              {syncStatus.cloudConnected
                ? `Sincronizado en la nube (${syncStatus.cloudWorkspaceId})`
                : syncStatus.serverConnected
                ? 'Sincronización local + JSON activa'
                : 'Guardado automático local activo'}
            </span>
          </footer>

          <NotificationsDrawer
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            activities={database.activities}
            courses={database.courses}
            messages={database.messages}
            onOpenCourse={handleOpenCourse}
          />

          <MessagesDrawer
            open={messagesOpen}
            onClose={() => setMessagesOpen(false)}
            currentUser={currentUser}
            users={database.users}
            messages={database.messages}
            onSendMessage={(msg) =>
              commitDatabase((prev) => ({
                ...prev,
                messages: [msg, ...prev.messages],
              }))
            }
          />

          <ProfileModal
            open={profileOpen}
            onClose={() => setProfileOpen(false)}
            currentUser={currentUser}
            onUpdateProfile={(updated) =>
              commitDatabase((prev) => ({
                ...prev,
                users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
              }))
            }
          />

          <VideoRoomModal
            open={videoOpen}
            onClose={() => setVideoOpen(false)}
            centerName={database.centerName}
            currentUser={currentUser}
          />
        </>
      )}

      <CloudSyncModal
        open={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
        syncStatus={syncStatus}
        workspaceId={workspaceConfig.workspaceId}
        joinCode={workspaceConfig.joinCode}
        onConnectCloud={handleConnectCloud}
        onDisconnectCloud={handleDisconnectCloud}
        onForcePushCloud={handleForcePushCloud}
        errorText={cloudError}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MoodleApp />
    </ErrorBoundary>
  );
}
