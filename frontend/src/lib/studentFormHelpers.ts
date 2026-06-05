/** UI labels for the student `year` field, which stores current semester (1–8). */
export const MAX_SEMESTER = 8;

export const SEMESTER_OPTIONS = Array.from({ length: MAX_SEMESTER }, (_, i) => i + 1);

export function formatSemester(semester: number): string {
  return `Semester ${semester}`;
}

/** Show empty number fields instead of 0 until the user enters a value. */
export function numInputValue(n: number): number | '' {
  return n === 0 ? '' : n;
}

export function parseFloatInput(value: string): number {
  return value === '' ? 0 : parseFloat(value) || 0;
}

export function parseIntInput(value: string): number {
  return value === '' ? 0 : parseInt(value, 10) || 0;
}

/** Count fields where 0 is valid; null means not entered yet (show empty). */
export function countInputValue(n: number | null): number | '' {
  return n === null ? '' : n;
}

export function parseCountInput(value: string): number | null {
  if (value === '') return null;
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : Math.max(0, n);
}

export const PREREQUISITE_GAPS_HELP =
  'How many required courses you still need to pass before you can move forward — e.g. foundation or pre-requisite subjects you have not completed yet. Enter 0 if you are up to date.';

/** Display labels for API risk_level / academic_outlook values. */
export const RISK_LEVEL_LABELS: Record<string, string> = {
  on_track: 'Graduation on track',
  low: 'Low dropout concern',
  medium: 'Moderate concern',
  high: 'High dropout risk',
  unknown: 'Not evaluated',
};

/** Human-readable labels for prediction risk-factor keys from the API. */
export const RISK_FACTOR_LABELS: Record<string, string> = {
  low_gpa: 'Low GPA',
  low_attendance: 'Low attendance',
  low_assignments: 'Low assignment completion',
  failed_courses: 'Failed courses',
  prerequisite_gaps: 'Prerequisite gaps',
  financial_stress: 'Financial stress',
  low_study_hours: 'Low study hours',
};
