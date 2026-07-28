import { api, getAccessToken } from './api';
import { ApiResponse, LessonAttendance, AttendanceSummary, AttendanceEntry, LessonAttachment } from '../types';

export const attendanceService = {
  async getLessonAttendance(lessonId: number): Promise<LessonAttendance> {
    const res = await api.get<ApiResponse<LessonAttendance>>(`/attendance/lesson/${lessonId}`);
    return res.data.data!;
  },

  async saveStudentAttendance(lessonId: number, entries: AttendanceEntry[], lessonNotes?: string): Promise<void> {
    await api.post(`/attendance/lesson/${lessonId}/students`, { entries, lessonNotes });
  },

  async uploadLessonAttachment(lessonUuid: string, file: File, audience: 'students' | 'staff'): Promise<LessonAttachment> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('audience', audience);
    const token = getAccessToken();
    const res = await fetch(`/api/v1/lessons/${lessonUuid}/attachments`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message ?? 'Falha ao enviar anexo');
    return json.data;
  },

  async deleteLessonAttachment(lessonUuid: string, attachmentUuid: string): Promise<void> {
    await api.delete(`/lessons/${lessonUuid}/attachments/${attachmentUuid}`);
  },

  async saveStaffAttendance(lessonId: number, entries: AttendanceEntry[], lessonNotes?: string): Promise<void> {
    await api.post(`/attendance/lesson/${lessonId}/staff`, { entries, lessonNotes });
  },

  async getStudentSummary(studentId: number, classId: number): Promise<AttendanceSummary> {
    const res = await api.get<ApiResponse<AttendanceSummary>>(`/attendance/student/${studentId}/class/${classId}`);
    return res.data.data!;
  },

  async getClassReport(classId: number): Promise<any[]> {
    const res = await api.get<ApiResponse<any[]>>(`/attendance/class/${classId}/report`);
    return res.data.data ?? [];
  },
};
