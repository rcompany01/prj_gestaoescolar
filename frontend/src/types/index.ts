export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: Record<string, string[]>;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface AuthUser {
  id: number;
  uuid: string;
  name: string;
  email: string;
  avatar: string | null;
  isSuperAdmin: boolean;
  tenantId: number | string | null;
  tenantSlug: string | null;
  tenantName?: string | null;
  roles: string[];
  lastLogin: string | null;
}

export interface Tenant {
  id: number;
  uuid: string;
  name: string;
  slug: string;
  plan: string;
  status: string;
  maxUsers: number;
  maxStudents: number;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: number;
  uuid: string;
  tenantId: number | null;
  name: string;
  email: string;
  status: string;
  avatar: string | null;
  isSuperAdmin: boolean;
  lastLogin: string | null;
  roleNames?: string;
  roles?: Role[];
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: number;
  uuid: string;
  tenantId: number | null;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions?: Permission[];
  createdAt: string;
}

export interface Module {
  id: number;
  uuid: string;
  name: string;
  icon: string;
  displayOrder: number;
  resources: Resource[];
}

export interface Resource {
  id: number;
  uuid: string;
  code: string;
  name: string;
  moduleName?: string;
  actions: Action[];
}

export interface Action {
  code: string;
  name: string;
}

export interface Permission {
  resourceCode: string;
  actionCode: string;
  isGranted: boolean;
}

export interface MenuItem {
  moduleId: number;
  moduleName: string;
  moduleIcon: string;
  moduleOrder: number;
  resourceId: number;
  resourceCode: string;
  resourceName: string;
}

export interface Course {
  id: number;
  uuid: string;
  tenantId: number;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Class {
  id: number;
  uuid: string;
  tenantId: number;
  courseId: number;
  courseName?: string;
  name: string;
  period: string;
  status: string;
  studentCount?: number;
  staff?: StaffMember[];
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: number;
  uuid: string;
  tenantId: number;
  name: string;
  whatsapp: string | null;
  photo: string | null;
  birthDate: string | null;
  status: string;
  enrollments?: Enrollment[];
  enrollmentStatus?: string;
  enrollmentUuid?: string;
  enrolledAt?: string;
  dropoutAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: number;
  uuid: string;
  studentId: number;
  classId: number;
  className?: string;
  courseName?: string;
  status: string;
  enrolledAt: string;
  dropoutAt: string | null;
  reactivatedAt: string | null;
}

export interface StaffMember {
  id: number;
  uuid: string;
  tenantId: number;
  name: string;
  whatsapp: string | null;
  photo: string | null;
  birthDate: string | null;
  status: string;
  role?: string;
  classes?: Class[];
  createdAt: string;
  updatedAt: string;
}

export interface LessonAttachment {
  uuid: string;
  originalName: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  audience: 'students' | 'staff';
  uploadedAt: string;
}

export interface Lesson {
  id: number;
  uuid: string;
  tenantId: number;
  classId: number;
  className?: string;
  instructorName?: string;
  name: string;
  date: string;
  type: 'presencial' | 'online';
  status: 'scheduled' | 'completed' | 'cancelled';
  notes?: string;
  staffNotes?: string;
  attachments?: LessonAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceEntry {
  participantId: number;
  status: 'present' | 'absent' | 'justified';
  justification?: string;
}

export interface LessonAttendance {
  lesson: Lesson;
  attendance: Array<{
    student: Student;
    attendance: { status: string; justification: string | null } | null;
    isRecorded: boolean;
  }>;
  staffAttendance: Array<{
    staff: StaffMember;
    attendance: { status: string; justification: string | null } | null;
    isRecorded: boolean;
  }>;
}

export interface AttendanceSummary {
  total_lessons: number;
  present_count: number;
  absent_count: number;
  justified_count: number;
}

export interface AuditLog {
  id: number;
  uuid: string;
  tenantId: number | null;
  userId: number | null;
  userName: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldData: string | null;
  newData: string | null;
  details?: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface Notification {
  id: number;
  uuid: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface SchoolConfig {
  tenantId: number;
  name: string | null;
  schoolName?: string | null;
  logo: string | null;
  phone: string | null;
  email?: string | null;
  address: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  cnpj?: string | null;
  academicYear?: string | null;
  minAttendancePercent?: number;
  passingGrade?: number;
  themeColor: string;
  settings: Record<string, unknown>;
}

export interface BackupFile {
  filename: string;
  sizeMB: number;
  createdAt: string;
}
