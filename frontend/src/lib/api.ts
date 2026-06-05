import {
  AuthUser,
  Course,
  CourseGuidanceRequest,
  CourseGuidanceResponse,
  Intervention,
  Prediction,
  Student,
  StudentApiItem,
  EarlyWarningListResponse,
  GpaPredictionPayload,
  GpaPredictionRecord,
  StudentTrackingResponse,
  StudentWithPrediction,
} from '../types/database';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

function authHeaders(token?: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiFetch<T>(path: string, method: ApiMethod, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: authHeaders(token),
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const detail = err.detail;
    if (Array.isArray(detail)) {
      const message = detail
        .map((item: { msg?: string }) => item.msg?.replace(/^Value error,\s*/i, '') ?? 'Validation failed')
        .join(' ');
      throw new Error(message);
    }
    throw new Error(typeof detail === 'string' ? detail : 'Request failed');
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function register(payload: {
  full_name: string;
  email: string;
  password: string;
  role: 'admin' | 'faculty' | 'student';
}): Promise<{ access_token: string; token_type: string; user: AuthUser }> {
  return apiFetch('/api/v1/auth/register', 'POST', undefined, payload);
}

export async function login(payload: {
  email: string;
  password: string;
}): Promise<{ access_token: string; token_type: string; user: AuthUser }> {
  return apiFetch('/api/v1/auth/login', 'POST', undefined, payload);
}

export async function adminLogin(payload: {
  email: string;
  password: string;
}): Promise<{ access_token: string; token_type: string; user: AuthUser }> {
  return apiFetch('/api/v1/auth/admin/login', 'POST', undefined, payload);
}

export async function getCurrentUser(token: string): Promise<AuthUser> {
  return apiFetch('/api/v1/auth/me', 'GET', token);
}

export async function fetchStudents(token: string): Promise<StudentWithPrediction[]> {
  const data: StudentApiItem[] = await apiFetch('/api/v1/students', 'GET', token);
  return data.map((item) => ({
    ...item.student,
    prediction: item.latest_prediction ?? undefined,
  }));
}

export async function createStudent(token: string, student: Partial<Student>): Promise<StudentWithPrediction> {
  const data: StudentApiItem = await apiFetch('/api/v1/students', 'POST', token, student);
  return {
    ...data.student,
    prediction: data.latest_prediction ?? undefined,
  };
}

export async function updateStudent(token: string, studentId: number, student: Partial<Student>): Promise<StudentWithPrediction> {
  const data: StudentApiItem = await apiFetch(`/api/v1/students/${studentId}`, 'PUT', token, student);
  return {
    ...data.student,
    prediction: data.latest_prediction ?? undefined,
  };
}

export async function deleteStudent(token: string, studentId: number): Promise<void> {
  await apiFetch(`/api/v1/students/${studentId}`, 'DELETE', token);
}

export async function createIntervention(
  token: string,
  studentId: number,
  payload: { counselor_name: string; note: string; action_plan: string; status?: string },
): Promise<Intervention> {
  return apiFetch(`/api/v1/students/${studentId}/interventions`, 'POST', token, payload);
}

export async function listInterventions(token: string, studentId: number): Promise<Intervention[]> {
  return apiFetch(`/api/v1/students/${studentId}/interventions`, 'GET', token);
}

export async function trainModel(
  token: string,
  payload: { use_synthetic_data: boolean; synthetic_size?: number; dataset_path?: string },
): Promise<{ message: string; model_name: string; trained_samples: number; accuracy: number }> {
  return apiFetch('/api/v1/models/train', 'POST', token, payload);
}

export function getReportUrl(studentId: number, token: string, format: 'pdf' | 'json' = 'pdf'): string {
  const encoded = encodeURIComponent(token);
  return `${API_BASE_URL}/api/v1/students/${studentId}/report?format=${format}&access_token=${encoded}`;
}

export async function fetchJsonReport(token: string, studentId: number): Promise<unknown> {
  return apiFetch(`/api/v1/students/${studentId}/report?format=json`, 'GET', token);
}

export async function downloadPdfReport(token: string, studentId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/students/${studentId}/report?format=pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error('Failed to download PDF report');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `eduguard_report_${studentId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function predictStudent(token: string, studentId: number): Promise<void> {
  await apiFetch(`/api/v1/students/${studentId}/predict`, 'POST', token);
}

export async function getAuthHealth(): Promise<{ status: string; service: string }> {
  return apiFetch('/health', 'GET');
}

export async function signOutLocal(): Promise<void> {
  return Promise.resolve();
}

export function normalizeStudentApi(data: StudentApiItem): StudentWithPrediction {
  return {
    ...data.student,
    prediction: data.latest_prediction ?? undefined,
  };
}

export interface SelfStudentPayload {
  student_id: string;
  department: string;
  year: number;
  gpa: number;
  attendance_rate: number;
  assignments_completed: number;
  total_assignments: number;
  failed_courses: number;
  prerequisite_gaps: number;
  study_hours_per_week: number;
  financial_stress_level: number;
  family_support_level: number;
}

export async function fetchMyStudent(token: string): Promise<StudentWithPrediction | null> {
  const data: StudentApiItem | null = await apiFetch('/api/v1/me/student', 'GET', token);
  if (!data) return null;
  return {
    ...data.student,
    prediction: data.latest_prediction ?? undefined,
  };
}

export async function submitMyStudent(token: string, payload: SelfStudentPayload): Promise<StudentWithPrediction> {
  const data: StudentApiItem = await apiFetch('/api/v1/me/student', 'POST', token, payload);
  return {
    ...data.student,
    prediction: data.latest_prediction ?? undefined,
  };
}

export async function downloadMyPdfReport(token: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/me/report?format=pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error('Failed to download PDF report');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'eduguard_my_report.pdf';
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

export async function fetchCourses(token: string, semester?: number): Promise<Course[]> {
  const qs = semester ? `?semester=${semester}` : '';
  return apiFetch(`/api/v1/courses${qs}`, 'GET', token);
}

export interface CoursePayload {
  code: string;
  title: string;
  credit_hours: number;
  credit_hours_text?: string | null;
  prerequisite_text?: string | null;
  prerequisite_codes?: string[];
  offered_in_semester?: number | null;
  difficulty?: number | null;
  instructor_permission?: boolean;
}

export async function createCourse(token: string, payload: CoursePayload): Promise<Course> {
  return apiFetch('/api/v1/courses', 'POST', token, payload);
}

export async function updateCourse(token: string, id: number, payload: Partial<CoursePayload>): Promise<Course> {
  return apiFetch(`/api/v1/courses/${id}`, 'PUT', token, payload);
}

export async function deleteCourse(token: string, id: number): Promise<void> {
  await apiFetch(`/api/v1/courses/${id}`, 'DELETE', token);
}

export async function importCoursesFromExcel(
  token: string,
  overwrite = false,
): Promise<{ inserted: number; updated: number; skipped: number; total: number }> {
  return apiFetch(`/api/v1/courses/import?overwrite=${overwrite}`, 'POST', token);
}

export async function requestCourseGuidance(
  token: string,
  payload: CourseGuidanceRequest,
): Promise<CourseGuidanceResponse> {
  return apiFetch('/api/v1/me/course-guidance', 'POST', token, payload);
}

// ---------------------------------------------------------------------------
// Student tracking
// ---------------------------------------------------------------------------

export async function fetchStudentTracking(
  token: string,
  studentId: number,
): Promise<StudentTrackingResponse> {
  return apiFetch(`/api/v1/students/${studentId}/tracking`, 'GET', token);
}

export async function fetchStudentPredictions(
  token: string,
  studentId: number,
): Promise<Prediction[]> {
  return apiFetch(`/api/v1/students/${studentId}/predictions`, 'GET', token);
}

// ---------------------------------------------------------------------------
// Early Warning System
// ---------------------------------------------------------------------------

export async function fetchMyEarlyWarnings(token: string): Promise<EarlyWarningListResponse> {
  return apiFetch('/api/v1/me/early-warnings', 'GET', token);
}

export async function markEarlyWarningRead(token: string, warningId: number) {
  return apiFetch(`/api/v1/me/early-warnings/${warningId}/read`, 'PATCH', token);
}

export async function markAllEarlyWarningsRead(token: string) {
  return apiFetch('/api/v1/me/early-warnings/read-all', 'POST', token);
}

// ---------------------------------------------------------------------------
// Semester GPA prediction
// ---------------------------------------------------------------------------

export async function submitGpaPrediction(
  token: string,
  payload: GpaPredictionPayload,
): Promise<GpaPredictionRecord> {
  return apiFetch('/api/v1/me/gpa-prediction', 'POST', token, payload);
}

export async function fetchGpaPredictions(
  token: string,
  semester?: number,
): Promise<GpaPredictionRecord[]> {
  const q = semester ? `?semester=${semester}` : '';
  return apiFetch(`/api/v1/me/gpa-predictions${q}`, 'GET', token);
}

export async function fetchLatestGpaPrediction(
  token: string,
  semester: number,
): Promise<GpaPredictionRecord | null> {
  return apiFetch(`/api/v1/me/gpa-predictions/latest?semester=${semester}`, 'GET', token);
}

