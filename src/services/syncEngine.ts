import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db as firestoreDb, handleFirestoreError, OperationType } from '../firebase';
import { INITIAL_MOODLE_DATABASE } from '../data/seedData';
import type {
  Activity,
  Course,
  Message,
  MoodleDatabase,
  MoodleUser,
  Submission,
} from '../types/moodle';
import { mergeDatabases, sanitizeDatabasePayload } from '../utils/moodleLogic';

const LOCAL_STORAGE_KEY = 'aulasur_moodle_malaga_db_v1';
const WORKSPACE_STORAGE_KEY = 'aulasur_cloud_workspace_v1';
const BROADCAST_CHANNEL_NAME = 'aulasur_moodle_malaga_sync_v1';

export const CLIENT_ID = `client-${Math.random().toString(36).slice(2, 10)}`;

export function loadLocalDatabase(): MoodleDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeDatabasePayload(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // fallback to seed
  }
  const seed = structuredClone(INITIAL_MOODLE_DATABASE);
  saveLocalDatabase(seed);
  return seed;
}

export function saveLocalDatabase(database: MoodleDatabase): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(database));
  } catch {
    // ignore storage quota edge cases
  }
}

export function getSavedWorkspaceConfig(): { workspaceId: string; joinCode: string } {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { workspaceId?: string; joinCode?: string };
      if (parsed.workspaceId && parsed.joinCode) {
        return { workspaceId: parsed.workspaceId, joinCode: parsed.joinCode };
      }
    }
  } catch {
    // default
  }
  return { workspaceId: 'malaga-emilios-studio', joinCode: 'MALAGA2026' };
}

export function saveWorkspaceConfig(workspaceId: string, joinCode: string): void {
  localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify({ workspaceId, joinCode }));
}

export function createBroadcastSync(onUpdate: (db: MoodleDatabase) => void): {
  publish: (db: MoodleDatabase) => void;
  close: () => void;
} {
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<{ db?: MoodleDatabase; clientId?: string }>) => {
        if (event.data?.clientId === CLIENT_ID) return;
        const sanitized = sanitizeDatabasePayload(event.data?.db);
        if (sanitized) onUpdate(sanitized);
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_STORAGE_KEY && e.newValue) {
      try {
        const sanitized = sanitizeDatabasePayload(JSON.parse(e.newValue));
        if (sanitized) onUpdate(sanitized);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', handleStorage);

  return {
    publish: (db: MoodleDatabase) => {
      try {
        channel?.postMessage({ db, clientId: CLIENT_ID });
      } catch {
        // ignore
      }
    },
    close: () => {
      channel?.close();
      window.removeEventListener('storage', handleStorage);
    },
  };
}

export async function checkExpressServerAvailable(): Promise<boolean> {
  try {
    const res = await fetch('./api/health', { method: 'GET' });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return false;
    const json = (await res.json()) as { ok?: boolean };
    return Boolean(json.ok);
  } catch {
    return false;
  }
}

export async function pushToExpressServer(
  db: MoodleDatabase,
  replace = false
): Promise<MoodleDatabase | null> {
  try {
    const res = await fetch('./api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ db, clientId: CLIENT_ID, replace }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return sanitizeDatabasePayload(json);
  } catch {
    return null;
  }
}

function tsToIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function ensureFirestoreWorkspace(
  firebaseUser: User,
  workspaceId: string,
  joinCode: string,
  centerName: string
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  const wsRef = doc(firestoreDb, 'workspaces', workspaceId);
  try {
    const snap = await getDoc(wsRef);
    if (!snap.exists()) {
      await setDoc(wsRef, {
        name: centerName.slice(0, 120),
        ownerId: firebaseUser.uid,
        ownerEmail: firebaseUser.email || 'docente@centrosmalaga.es',
        joinCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const memberRef = doc(firestoreDb, 'workspaces', workspaceId, 'members', firebaseUser.uid);
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      const wsSnap2 = await getDoc(wsRef);
      const isOwner = wsSnap2.exists() && wsSnap2.data()?.ownerId === firebaseUser.uid;
      await setDoc(memberRef, {
        uid: firebaseUser.uid,
        email: firebaseUser.email || 'docente@centrosmalaga.es',
        role: isOwner ? 'owner' : 'member',
        joinCode,
        joinedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }
}

export async function pushDatabaseToFirestore(
  firebaseUser: User,
  workspaceId: string,
  database: MoodleDatabase
): Promise<void> {
  const uid = firebaseUser.uid;
  const basePath = `workspaces/${workspaceId}`;

  try {
    for (const user of database.users.slice(0, 100)) {
      const ref = doc(firestoreDb, 'workspaces', workspaceId, 'users', user.id);
      const existing = await getDoc(ref);
      const payload = {
        id: user.id,
        username: user.username.slice(0, 64),
        password: user.password.slice(0, 128),
        fullName: user.fullName.slice(0, 120),
        email: (user.email || '').slice(0, 160),
        role: user.role,
        groupLabel: (user.groupLabel || '').slice(0, 64),
        enrolledCourseIds: user.enrolledCourseIds.slice(0, 50),
      };
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const course of database.courses.slice(0, 50)) {
      const ref = doc(firestoreDb, 'workspaces', workspaceId, 'courses', course.id);
      const existing = await getDoc(ref);
      const payload = {
        id: course.id,
        shortName: course.shortName.slice(0, 40),
        title: course.title.slice(0, 140),
        category: course.category.slice(0, 80),
        description: (course.description || '').slice(0, 1200),
        bannerKey: course.bannerKey,
        teacherUsername: course.teacherUsername.slice(0, 64),
        sections: course.sections.slice(0, 20),
        visible: Boolean(course.visible),
      };
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const act of database.activities.slice(0, 100)) {
      const ref = doc(firestoreDb, 'workspaces', workspaceId, 'activities', act.id);
      const existing = await getDoc(ref);
      const payload = {
        id: act.id,
        courseId: act.courseId,
        sectionIndex: act.sectionIndex,
        type: act.type,
        title: act.title.slice(0, 160),
        instructions: (act.instructions || '').slice(0, 4000),
        dueDate: (act.dueDate || '').slice(0, 40),
        maxScore: act.maxScore,
        timeLimitMinutes: act.timeLimitMinutes ?? 0,
        questions: act.questions.slice(0, 40),
        resourceUrl: (act.resourceUrl || '').slice(0, 500),
      };
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const sub of database.submissions.slice(0, 200)) {
      const ref = doc(firestoreDb, 'workspaces', workspaceId, 'submissions', sub.id);
      const existing = await getDoc(ref);
      const payload = {
        id: sub.id,
        activityId: sub.activityId,
        courseId: sub.courseId,
        studentUsername: sub.studentUsername.slice(0, 64),
        studentFullName: sub.studentFullName.slice(0, 120),
        textResponse: (sub.textResponse || '').slice(0, 4000),
        attachmentName: (sub.attachmentName || '').slice(0, 200),
        quizAnswers: sub.quizAnswers.slice(0, 40),
        score: sub.score ?? 0,
        maxScore: sub.maxScore,
        status: sub.status,
        feedback: (sub.feedback || '').slice(0, 1000),
      };
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          authorId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (existing.data()?.status === 'submitted') {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const msg of database.messages.slice(0, 100)) {
      const ref = doc(firestoreDb, 'workspaces', workspaceId, 'messages', msg.id);
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          id: msg.id,
          channel: msg.channel,
          courseId: (msg.courseId || '').slice(0, 128),
          senderUsername: msg.senderUsername.slice(0, 64),
          senderFullName: msg.senderFullName.slice(0, 120),
          recipientUsername: (msg.recipientUsername || '').slice(0, 64),
          subject: msg.subject.slice(0, 160),
          body: msg.body.slice(0, 2000),
          authorId: uid,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, basePath);
  }
}

export async function deleteFirestoreDoc(
  workspaceId: string,
  collectionName: 'users' | 'courses' | 'activities' | 'submissions' | 'messages',
  docId: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/${collectionName}/${docId}`;
  try {
    await deleteDoc(doc(firestoreDb, 'workspaces', workspaceId, collectionName, docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeFirestoreWorkspace(
  workspaceId: string,
  getCurrentDb: () => MoodleDatabase,
  onMerged: (next: MoodleDatabase) => void
): () => void {
  const unsubs: (() => void)[] = [];

  const handleCol = <T>(
    colName: 'users' | 'courses' | 'activities' | 'submissions' | 'messages',
    mapper: (data: Record<string, unknown>) => T,
    apply: (base: MoodleDatabase, items: T[]) => MoodleDatabase
  ) => {
    const path = `workspaces/${workspaceId}/${colName}`;
    const q = query(collection(firestoreDb, 'workspaces', workspaceId, colName), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (snap.empty) return;
        const items = snap.docs.map((d) => mapper(d.data() as Record<string, unknown>));
        const current = getCurrentDb();
        const remoteSlice = apply(current, items);
        remoteSlice.updatedAt = new Date().toISOString();
        onMerged(mergeDatabases(current, remoteSlice));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    unsubs.push(unsub);
  };

  handleCol<MoodleUser>(
    'users',
    (d) => ({
      id: String(d.id),
      username: String(d.username),
      password: String(d.password),
      fullName: String(d.fullName),
      email: d.email ? String(d.email) : undefined,
      role: d.role as MoodleUser['role'],
      groupLabel: d.groupLabel ? String(d.groupLabel) : undefined,
      enrolledCourseIds: Array.isArray(d.enrolledCourseIds) ? d.enrolledCourseIds.map(String) : [],
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }),
    (base, users) => ({ ...base, users })
  );

  handleCol<Course>(
    'courses',
    (d) => ({
      id: String(d.id),
      shortName: String(d.shortName),
      title: String(d.title),
      category: String(d.category),
      description: d.description ? String(d.description) : undefined,
      bannerKey: (d.bannerKey as Course['bannerKey']) || 'general',
      teacherUsername: String(d.teacherUsername),
      sections: Array.isArray(d.sections) ? d.sections.map(String) : [],
      visible: Boolean(d.visible),
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }),
    (base, courses) => ({ ...base, courses })
  );

  handleCol<Activity>(
    'activities',
    (d) => ({
      id: String(d.id),
      courseId: String(d.courseId),
      sectionIndex: Number(d.sectionIndex) || 0,
      type: d.type as Activity['type'],
      title: String(d.title),
      instructions: d.instructions ? String(d.instructions) : undefined,
      dueDate: d.dueDate ? String(d.dueDate) : undefined,
      maxScore: Number(d.maxScore) || 0,
      timeLimitMinutes: d.timeLimitMinutes ? Number(d.timeLimitMinutes) : undefined,
      questions: Array.isArray(d.questions) ? (d.questions as Activity['questions']) : [],
      resourceUrl: d.resourceUrl ? String(d.resourceUrl) : undefined,
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }),
    (base, activities) => ({ ...base, activities })
  );

  handleCol<Submission>(
    'submissions',
    (d) => ({
      id: String(d.id),
      activityId: String(d.activityId),
      courseId: String(d.courseId),
      studentUsername: String(d.studentUsername),
      studentFullName: String(d.studentFullName),
      textResponse: d.textResponse ? String(d.textResponse) : undefined,
      attachmentName: d.attachmentName ? String(d.attachmentName) : undefined,
      quizAnswers: Array.isArray(d.quizAnswers) ? d.quizAnswers.map(Number) : [],
      score: typeof d.score === 'number' ? d.score : undefined,
      maxScore: Number(d.maxScore) || 10,
      status: (d.status as Submission['status']) || 'submitted',
      feedback: d.feedback ? String(d.feedback) : undefined,
      createdAt: tsToIso(d.createdAt),
      updatedAt: tsToIso(d.updatedAt),
    }),
    (base, submissions) => ({ ...base, submissions })
  );

  handleCol<Message>(
    'messages',
    (d) => ({
      id: String(d.id),
      channel: (d.channel as Message['channel']) || 'announcement',
      courseId: d.courseId ? String(d.courseId) : undefined,
      senderUsername: String(d.senderUsername),
      senderFullName: String(d.senderFullName),
      recipientUsername: d.recipientUsername ? String(d.recipientUsername) : undefined,
      subject: String(d.subject),
      body: String(d.body),
      createdAt: tsToIso(d.createdAt),
    }),
    (base, messages) => ({ ...base, messages })
  );

  return () => {
    for (const u of unsubs) u();
  };
}
