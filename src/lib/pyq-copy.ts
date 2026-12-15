export const pyqCopy = {
  filters: 'Paper filters',
  year: 'Year', shift: 'Shift', status: 'Status on this device', order: 'Sort by',
  allYears: 'All years', allShifts: 'All shifts', reset: 'Reset Filters',
  marks: 'marks', stage: 'CBT', graduate: 'Graduate', undergraduate: 'Undergraduate',
  statuses: {
    all: 'All attempts', fresh: 'Not attempted', active: 'In progress',
    expired: 'Time expired', completed: 'Completed',
  },
  orders: {
    newest: 'Newest first', oldest: 'Oldest first', recent: 'Recently attempted',
    fresh: 'Unattempted first', score: 'Highest previous score',
  },
  en: { language: 'English →', fresh: 'Start test', active: 'Resume test', expired: 'Open expired test', completed: 'Reattempt', result: 'View analysis' },
  hi: { language: 'हिंदी →', fresh: 'टेस्ट शुरू करें', active: 'जारी रखें', expired: 'समय समाप्त', completed: 'फिर से दें', result: 'विश्लेषण देखें' },
} as const;
