import type { MoodleDatabase } from '../types/moodle';

const BASE_TIMESTAMP = '2026-09-15T08:30:00.000Z';

export const INITIAL_MOODLE_DATABASE: MoodleDatabase = {
  version: 1,
  centerName: 'Moodle Centros Málaga',
  province: 'Málaga · Junta de Andalucía',
  updatedAt: BASE_TIMESTAMP,
  users: [
    {
      id: 'user-emilios-studio',
      username: 'Emilios.Studio',
      password: 'MiMoodle2026+',
      fullName: 'Emilio J.',
      email: '',
      role: 'admin',
      groupLabel: 'Profesorado · Administración',
      enrolledCourseIds: [],
      createdAt: BASE_TIMESTAMP,
      updatedAt: BASE_TIMESTAMP,
    },
  ],
  courses: [],
  activities: [],
  submissions: [],
  messages: [],
};
