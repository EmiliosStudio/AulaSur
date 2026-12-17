import type {
  Activity,
  Course,
  MoodleDatabase,
  MoodleUser,
  QuizQuestion,
  Submission,
} from '../types/moodle';

export interface QuizGradeResult {
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  perQuestion: {
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    earnedPoints: number;
    maxPoints: number;
  }[];
}

export interface TimelineItem {
  activity: Activity;
  course: Course;
  submitted: boolean;
  submission?: Submission;
}

export function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function slugifyId(prefix: string, raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${cleaned || 'item'}-${rand}`;
}

export function authenticateUser(
  users: MoodleUser[],
  usernameInput: string,
  passwordInput: string
): MoodleUser | null {
  const cleanUser = usernameInput.trim().toLowerCase();
  if (!cleanUser || !passwordInput) return null;
  const found = users.find(
    (u) => u.username.trim().toLowerCase() === cleanUser && u.password === passwordInput
  );
  return found ?? null;
}

export function gradeQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: number[],
  configuredMaxScore?: number
): QuizGradeResult {
  if (questions.length === 0) {
    return {
      score: 0,
      maxScore: configuredMaxScore ?? 0,
      percentage: 0,
      correctCount: 0,
      totalQuestions: 0,
      perQuestion: [],
    };
  }

  let rawEarned = 0;
  let rawTotal = 0;
  let correctCount = 0;

  const perQuestion = questions.map((q, idx) => {
    const selectedIndex = typeof selectedAnswers[idx] === 'number' ? selectedAnswers[idx] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    const pts = Math.max(0, Number(q.points) || 1);
    rawTotal += pts;
    const earnedPoints = isCorrect ? pts : 0;
    if (isCorrect) {
      rawEarned += pts;
      correctCount += 1;
    }
    return {
      questionId: q.id,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      earnedPoints,
      maxPoints: pts,
    };
  });

  const targetMax = configuredMaxScore && configuredMaxScore > 0 ? configuredMaxScore : rawTotal;
  const scaledScore =
    rawTotal > 0 ? Math.round(((rawEarned / rawTotal) * targetMax) * 100) / 100 : 0;
  const percentage = rawTotal > 0 ? Math.round((rawEarned / rawTotal) * 100) : 0;

  return {
    score: scaledScore,
    maxScore: targetMax,
    percentage,
    correctCount,
    totalQuestions: questions.length,
    perQuestion,
  };
}

export function calculateCourseProgress(
  activities: Activity[],
  submissions: Submission[],
  courseId: string,
  studentUsername: string
): { completed: number; total: number; percentage: number } {
  const gradable = activities.filter(
    (a) => a.courseId === courseId && (a.type === 'tarea' || a.type === 'cuestionario')
  );
  if (gradable.length === 0) {
    return { completed: 0, total: 0, percentage: 100 };
  }
  const submittedActivityIds = new Set(
    submissions
      .filter((s) => s.courseId === courseId && s.studentUsername === studentUsername)
      .map((s) => s.activityId)
  );
  const completed = gradable.filter((a) => submittedActivityIds.has(a.id)).length;
  return {
    completed,
    total: gradable.length,
    percentage: Math.round((completed / gradable.length) * 100),
  };
}

export function getVisibleCoursesForUser(courses: Course[], user: MoodleUser): Course[] {
  if (user.role === 'admin' || user.role === 'teacher') {
    return courses;
  }
  const enrolled = new Set(user.enrolledCourseIds);
  return courses.filter((c) => c.visible && enrolled.has(c.id));
}

export function getPendingTimelineItems(
  courses: Course[],
  activities: Activity[],
  submissions: Submission[],
  user: MoodleUser
): TimelineItem[] {
  const visibleCourses = getVisibleCoursesForUser(courses, user);
  const courseMap = new Map(visibleCourses.map((c) => [c.id, c]));

  const items: TimelineItem[] = [];
  for (const act of activities) {
    if (act.type !== 'tarea' && act.type !== 'cuestionario') continue;
    const course = courseMap.get(act.courseId);
    if (!course) continue;
    const sub = submissions.find(
      (s) => s.activityId === act.id && s.studentUsername === user.username
    );
    items.push({
      activity: act,
      course,
      submitted: Boolean(sub),
      submission: sub,
    });
  }

  return items.sort((a, b) => {
    const da = a.activity.dueDate || '9999-12-31';
    const db = b.activity.dueDate || '9999-12-31';
    return da.localeCompare(db);
  });
}

function mergeArrayById<T extends { id: string; updatedAt?: string; createdAt: string }>(
  localArr: T[],
  remoteArr: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of localArr) {
    map.set(item.id, item);
  }
  for (const remoteItem of remoteArr) {
    const existing = map.get(remoteItem.id);
    if (!existing) {
      map.set(remoteItem.id, remoteItem);
    } else {
      const existingTime = existing.updatedAt || existing.createdAt;
      const remoteTime = remoteItem.updatedAt || remoteItem.createdAt;
      if (remoteTime >= existingTime) {
        map.set(remoteItem.id, remoteItem);
      }
    }
  }
  return Array.from(map.values());
}

export function mergeDatabases(localDb: MoodleDatabase, remoteDb: MoodleDatabase): MoodleDatabase {
  if (remoteDb.updatedAt === localDb.updatedAt) {
    return remoteDb;
  }
  const newerMeta = remoteDb.updatedAt >= localDb.updatedAt ? remoteDb : localDb;
  return {
    version: Math.max(localDb.version, remoteDb.version),
    centerName: newerMeta.centerName,
    province: newerMeta.province,
    updatedAt: newerMeta.updatedAt,
    users: mergeArrayById(localDb.users, remoteDb.users),
    courses: mergeArrayById(localDb.courses, remoteDb.courses),
    activities: mergeArrayById(localDb.activities, remoteDb.activities),
    submissions: mergeArrayById(localDb.submissions, remoteDb.submissions),
    messages: mergeArrayById(localDb.messages, remoteDb.messages),
  };
}

export function sanitizeDatabasePayload(input: unknown): MoodleDatabase | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Partial<MoodleDatabase>;
  if (!Array.isArray(obj.users) || !Array.isArray(obj.courses) || !Array.isArray(obj.activities)) {
    return null;
  }
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    centerName: typeof obj.centerName === 'string' && obj.centerName.trim() ? obj.centerName.slice(0, 120) : 'Moodle Centros Málaga',
    province: typeof obj.province === 'string' && obj.province.trim() ? obj.province.slice(0, 120) : 'Málaga · Junta de Andalucía',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    users: obj.users.slice(0, 500),
    courses: obj.courses.slice(0, 100),
    activities: obj.activities.slice(0, 500),
    submissions: Array.isArray(obj.submissions) ? obj.submissions.slice(0, 2000) : [],
    messages: Array.isArray(obj.messages) ? obj.messages.slice(0, 500) : [],
  };
}
