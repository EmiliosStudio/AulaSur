export type UserRole = 'admin' | 'teacher' | 'student';

export type BannerKey = 'mates' | 'lengua' | 'tecnologia' | 'general';

export type ActivityType = 'tarea' | 'cuestionario' | 'recurso' | 'foro';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
  explanation?: string;
}

export interface MoodleUser {
  id: string;
  username: string;
  password: string;
  fullName: string;
  email?: string;
  role: UserRole;
  groupLabel?: string;
  enrolledCourseIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Course {
  id: string;
  shortName: string;
  title: string;
  category: string;
  description?: string;
  bannerKey: BannerKey;
  teacherUsername: string;
  sections: string[];
  visible: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  courseId: string;
  sectionIndex: number;
  type: ActivityType;
  title: string;
  instructions?: string;
  dueDate?: string;
  maxScore: number;
  timeLimitMinutes?: number;
  questions: QuizQuestion[];
  resourceUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string;
  activityId: string;
  courseId: string;
  studentUsername: string;
  studentFullName: string;
  textResponse?: string;
  attachmentName?: string;
  quizAnswers: number[];
  score?: number;
  maxScore: number;
  status: 'submitted' | 'graded';
  feedback?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  channel: 'announcement' | 'direct';
  courseId?: string;
  senderUsername: string;
  senderFullName: string;
  recipientUsername?: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface MoodleDatabase {
  version: number;
  centerName: string;
  province: string;
  updatedAt: string;
  users: MoodleUser[];
  courses: Course[];
  activities: Activity[];
  submissions: Submission[];
  messages: Message[];
}

export interface SyncStatus {
  localSavedAt: string | null;
  serverConnected: boolean;
  cloudConnected: boolean;
  cloudWorkspaceId: string | null;
  cloudEmail: string | null;
  lastSyncSource: 'local' | 'broadcast' | 'server' | 'firebase';
}
