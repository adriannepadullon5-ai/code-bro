export const demoStudent = {
  firstName: 'Maya',
  displayName: 'Maya Chen',
  initials: 'MC',
  skillLevel: 'Beginner',
  level: 3,
  xp: 1250,
  streak: 7,
  badges: 4,
  modulesDone: 2,
  modulesTotal: 6,
  pathProgress: 0.33,
  lessonProgress: 0.4,
} as const;

export const demoWeek = [
  { label: 'Mon', completed: true },
  { label: 'Tue', completed: true },
  { label: 'Wed', completed: true },
  { label: 'Thu', completed: true },
  { label: 'Fri', completed: true },
  { label: 'Sat', completed: true },
  { label: 'Sun', completed: false, isToday: true },
] as const;
