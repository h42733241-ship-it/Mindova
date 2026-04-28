export type MascotType = 'cat' | 'bunny' | 'bear' | 'chick' | 'panda';

export interface UserProfile {
  name: string;
  avatar: string;
  points: number;
  level: number;
  streak: number;
  lastStudyDate: string | null;
  totalHours: number;
  dailyGoalHours: number;
  mochiExp: number;
  mascotType: MascotType;
  mascotColor: string;
  badges: string[];
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  category: string;
  icon?: string;
}

export interface StudySession {
  date: string;
  durationMinutes: number;
}

export interface AppState {
  profile: UserProfile;
  tasks: Task[];
  sessions: StudySession[];
}

export const INITIAL_USER: UserProfile = {
  name: "New Student",
  avatar: "✨",
  points: 0,
  level: 1,
  streak: 0,
  lastStudyDate: null,
  totalHours: 0,
  dailyGoalHours: 2,
  mochiExp: 0,
  mascotType: 'bunny',
  mascotColor: '#FFD1DC',
  badges: []
};
