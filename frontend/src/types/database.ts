export interface Profile {
  id: number;
  email: string;
  full_name: string;
  role: 'admin' | 'faculty' | 'student';
  created_at: string;
}

export interface Student {
  id: number;
  student_id: string;
  full_name: string;
  email: string;
  department: string;
  /** Current semester (1–8); stored as `year` in the API for compatibility. */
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
  created_at: string;
  updated_at: string;
}

export interface Prediction {
  id: number;
  student_id: number;
  risk_level: 'low' | 'medium' | 'high';
  risk_score: number;
  probability: number;
  factors: Record<string, boolean>;
  recommendations: string[];
  guidance: Array<{ title: string; detail: string }>;
  explanation: string;
  predicted_at: string;
}

export interface StudentWithPrediction extends Student {
  prediction?: Prediction;
}

export interface StudentApiItem {
  student: Student;
  latest_prediction: Prediction | null;
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: 'admin' | 'faculty' | 'student';
  created_at: string;
}

export interface Intervention {
  id: number;
  student_id: number;
  counselor_name: string;
  note: string;
  action_plan: string;
  status: string;
  created_at: string;
}

export interface Course {
  id: number;
  code: string;
  title: string;
  credit_hours: number;
  credit_hours_text: string | null;
  prerequisite_text: string | null;
  prerequisite_codes: string[];
  offered_in_semester: number | null;
  difficulty: number | null;
  instructor_permission: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseRecommendation {
  code: string;
  title: string;
  credit_hours: number;
  offered_in_semester: number | null;
  difficulty: number | null;
  warning: string | null;
}

export interface BlockedCourse {
  code: string;
  title: string;
  reason: string;
  missing_prerequisites: string[];
  failed_prerequisites: string[];
}

export interface CourseGuidanceResponse {
  target_semester: number | null;
  credit_limit: number;
  recommended: CourseRecommendation[];
  deferred: CourseRecommendation[];
  blocked: BlockedCourse[];
  total_recommended_credits: number;
  weak_student: boolean;
  summary: string;
  notes: string[];
}

export interface CourseGuidanceRequest {
  passed_courses: string[];
  failed_courses: string[];
  target_semester?: number | null;
  /** Semester whose Pass/Fail the student entered (normally target_semester − 1). */
  previous_semester?: number | null;
  credit_limit?: number;
}

export interface StudentTimelineEvent {
  kind: 'created' | 'prediction' | 'intervention' | string;
  occurred_at: string;
  summary: string;
  risk_level?: string | null;
  risk_score?: number | null;
  counselor_name?: string | null;
  status?: string | null;
  detail?: string | null;
}

export interface StudentTrackingResponse {
  student: Student;
  latest_prediction: Prediction | null;
  predictions: Prediction[];
  interventions: Intervention[];
  timeline: StudentTimelineEvent[];
}

export interface EarlyWarningNotification {
  id: number;
  user_id: number;
  student_id: number | null;
  prediction_id: number | null;
  risk_level: 'low' | 'medium' | 'high';
  title: string;
  message: string;
  email_sent: boolean;
  read_at: string | null;
  created_at: string;
}

export interface EarlyWarningListResponse {
  items: EarlyWarningNotification[];
  unread_count: number;
}

export interface ScoredMark {
  score: number;
  max_score: number;
  percentage?: number;
}

export interface SubjectGpaBreakdown {
  subject_name: string;
  credit_hours: number;
  quizzes: ScoredMark[];
  assignments: ScoredMark[];
  midterm_mark: number;
  midterm_max: number;
  midterm_percentage: number;
  quiz_average: number;
  assignment_average: number;
  quiz_assignment_average: number;
  estimated_final_mark: number;
  final_exam_max: number;
  final_exam_percentage: number;
  projected_final: number;
  projected_percentage: number;
  letter_grade: string;
  grade_points: number;
}

export interface GpaPredictionRecord {
  id: number;
  student_id: number;
  semester: number;
  predicted_gpa: number;
  subjects: SubjectGpaBreakdown[];
  created_at: string;
}

export interface GpaPredictionPayload {
  semester: number;
  subjects: Array<{
    subject_name: string;
    credit_hours: number;
    quizzes: Array<{ score: number; max_score: number }>;
    assignments: Array<{ score: number; max_score: number }>;
    midterm_mark: number;
    estimated_final_mark: number;
  }>;
}
