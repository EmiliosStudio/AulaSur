import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_MOODLE_DATABASE } from '../data/seedData';
import type { Activity, Course, MoodleUser } from '../types/moodle';
import {
  authenticateUser,
  calculateCourseProgress,
  getPendingTimelineItems,
  gradeQuizAttempt,
  isValidId,
  mergeDatabases,
  sanitizeDatabasePayload,
} from './moodleLogic';

const SAMPLE_COURSE: Course = {
  id: 'course-test-1',
  shortName: 'TEST-1',
  title: 'Curso de Prueba',
  category: 'General',
  description: 'Descripción',
  bannerKey: 'mates',
  teacherUsername: 'Emilios.Studio',
  sections: ['Tema 0', 'Tema 1'],
  visible: true,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
};

const SAMPLE_ACTIVITIES: Activity[] = [
  {
    id: 'act-task-1',
    courseId: 'course-test-1',
    sectionIndex: 1,
    type: 'tarea',
    title: 'Tarea 1',
    instructions: 'Resolver ejercicios',
    dueDate: '2026-12-22',
    maxScore: 10,
    questions: [],
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  },
  {
    id: 'act-quiz-1',
    courseId: 'course-test-1',
    sectionIndex: 1,
    type: 'cuestionario',
    title: 'Cuestionario 1',
    instructions: 'Test rápido',
    dueDate: '2026-12-24',
    maxScore: 10,
    timeLimitMinutes: 10,
    questions: [
      { id: 'q1', prompt: 'P1', options: ['A', 'B', 'C', 'D'], correctIndex: 1, points: 3 },
      { id: 'q2', prompt: 'P2', options: ['A', 'B', 'C', 'D'], correctIndex: 2, points: 4 },
      { id: 'q3', prompt: 'P3', options: ['A', 'B', 'C', 'D'], correctIndex: 0, points: 3 },
    ],
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  },
];

test('INITIAL_MOODLE_DATABASE starts clean with only Emilios.Studio and no demo data', () => {
  assert.equal(INITIAL_MOODLE_DATABASE.users.length, 1);
  assert.equal(INITIAL_MOODLE_DATABASE.courses.length, 0);
  assert.equal(INITIAL_MOODLE_DATABASE.activities.length, 0);
  assert.equal(INITIAL_MOODLE_DATABASE.messages.length, 0);
  assert.equal(INITIAL_MOODLE_DATABASE.centerName.includes('IES'), false);

  const ok = authenticateUser(INITIAL_MOODLE_DATABASE.users, 'Emilios.Studio', 'MiMoodle2026+');
  assert.ok(ok);
  assert.equal(ok.username, 'Emilios.Studio');
  assert.equal(ok.role, 'admin');

  const caseInsensitiveUser = authenticateUser(INITIAL_MOODLE_DATABASE.users, '  emilios.studio ', 'MiMoodle2026+');
  assert.ok(caseInsensitiveUser);

  const badPass = authenticateUser(INITIAL_MOODLE_DATABASE.users, 'Emilios.Studio', 'wrong');
  assert.equal(badPass, null);
});

test('gradeQuizAttempt computes exact score, scaled maxScore, and per-question breakdown', () => {
  const quiz = SAMPLE_ACTIVITIES[1];
  const fullScore = gradeQuizAttempt(quiz.questions, [1, 2, 0], quiz.maxScore);
  assert.equal(fullScore.score, 10);
  assert.equal(fullScore.percentage, 100);
  assert.equal(fullScore.correctCount, 3);

  const partial = gradeQuizAttempt(quiz.questions, [1, 0, 0], quiz.maxScore);
  assert.equal(partial.correctCount, 2);
  assert.equal(partial.score, 6);
  assert.equal(partial.percentage, 60);
});

test('calculateCourseProgress counts completed tasks and quizzes for student', () => {
  const before = calculateCourseProgress(SAMPLE_ACTIVITIES, [], 'course-test-1', 'alumno.prueba');
  assert.equal(before.total, 2);
  assert.equal(before.completed, 0);
  assert.equal(before.percentage, 0);

  const after = calculateCourseProgress(
    SAMPLE_ACTIVITIES,
    [
      {
        id: 'sub-1',
        activityId: 'act-task-1',
        courseId: 'course-test-1',
        studentUsername: 'alumno.prueba',
        studentFullName: 'Alumno Prueba',
        quizAnswers: [],
        maxScore: 10,
        status: 'submitted',
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-01T10:00:00.000Z',
      },
    ],
    'course-test-1',
    'alumno.prueba'
  );
  assert.equal(after.completed, 1);
  assert.equal(after.percentage, 50);
});

test('getPendingTimelineItems orders upcoming gradable activities by dueDate', () => {
  const student: MoodleUser = {
    id: 'user-student-1',
    username: 'alumno.prueba',
    password: 'Pass2026+',
    fullName: 'Alumno Prueba',
    role: 'student',
    enrolledCourseIds: ['course-test-1'],
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  };
  const items = getPendingTimelineItems([SAMPLE_COURSE], SAMPLE_ACTIVITIES, [], student);
  assert.equal(items.length, 2);
  assert.equal(items[0].activity.dueDate, '2026-12-22');
});

test('mergeDatabases preserves newer items from both local and remote updates', () => {
  const local = structuredClone(INITIAL_MOODLE_DATABASE);
  const remote = structuredClone(INITIAL_MOODLE_DATABASE);

  local.users.push({
    id: 'user-local-only',
    username: 'pablo.local',
    password: 'Password1!',
    fullName: 'Pablo Local',
    role: 'student',
    enrolledCourseIds: [],
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
  });
  remote.users.push({
    id: 'user-remote-only',
    username: 'sofia.remote',
    password: 'Password1!',
    fullName: 'Sofía Remota',
    role: 'student',
    enrolledCourseIds: [],
    createdAt: '2026-10-02T11:00:00.000Z',
    updatedAt: '2026-10-02T11:00:00.000Z',
  });
  remote.updatedAt = '2026-10-02T11:00:00.000Z';

  const merged = mergeDatabases(local, remote);
  assert.ok(merged.users.some((u) => u.username === 'pablo.local'));
  assert.ok(merged.users.some((u) => u.username === 'sofia.remote'));
  assert.equal(isValidId('user-local-only'), true);
  assert.equal(isValidId('invalid id!'), false);
  assert.ok(sanitizeDatabasePayload(merged));
});
