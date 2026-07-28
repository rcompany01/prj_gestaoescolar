import { api } from './api';
import { ApiResponse, Class, Student, StaffMember } from '../types';

export interface AttendanceByClassLesson {
  id: number;
  uuid: string;
  name: string;
  date: string;
  status: string;
}

export interface AttendanceCell {
  status: 'present' | 'absent' | 'justified';
  justification: string | null;
}

export interface AttendanceByClassStudentRow {
  student: Student;
  attendanceByLesson: Record<number, AttendanceCell | null>;
}

export interface AttendanceByClassStaffRow {
  staff: StaffMember;
  attendanceByLesson: Record<number, AttendanceCell | null>;
}

export interface AttendanceByClassReport {
  class: Class;
  lessons: AttendanceByClassLesson[];
  students: AttendanceByClassStudentRow[];
  staff: AttendanceByClassStaffRow[];
}

export const reportsService = {
  async getAttendanceByClass(classUuid: string): Promise<AttendanceByClassReport> {
    const res = await api.get<ApiResponse<AttendanceByClassReport>>(`/reports/attendance-by-class/${classUuid}`);
    return res.data.data!;
  },
};
