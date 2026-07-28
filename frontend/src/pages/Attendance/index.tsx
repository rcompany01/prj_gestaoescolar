import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Box, TextField, MenuItem, Select, FormControl, InputLabel,
  Card, Typography, Button, Stack, Avatar,
  ToggleButtonGroup, ToggleButton, Alert, CircularProgress, Grid,
  Dialog, IconButton, Link,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DescriptionIcon from '@mui/icons-material/Description';
import DeleteIcon from '@mui/icons-material/Delete';
import CakeIcon from '@mui/icons-material/Cake';
import PersonIcon from '@mui/icons-material/Person';
import BadgeIcon from '@mui/icons-material/Badge';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lessonService, classService } from '../../services/crud.service';
import { attendanceService } from '../../services/attendance.service';
import { AttendanceEntry, Lesson } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import StatusChip from '../../components/common/StatusChip';
import { formatDate, formatFileSize, formatDayMonth } from '../../utils/format';

const MAX_ATTACHMENT_SIZE = 15 * 1024 * 1024;

type ViewMode = 'students' | 'staff';

export default function AttendancePage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('students');
  const [attendanceMap, setAttendanceMap] = useState<Record<number, AttendanceEntry>>({});
  const [staffAttendanceMap, setStaffAttendanceMap] = useState<Record<number, AttendanceEntry>>({});
  const [studentNotes, setStudentNotes] = useState('');
  const [staffNotes, setStaffNotes] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'present' | 'absent' | 'justified'>('all');
  const [search, setSearch] = useState('');
  const [photoModalSrc, setPhotoModalSrc] = useState<string | null>(null);
  const [attachError, setAttachError] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: classes } = useQuery({
    queryKey: ['classes-attendance'],
    queryFn: () => classService.list({ limit: 200, status: 'active' }),
    enabled: can('attendance', 'VIEW'),
  });

  const { data: lessons } = useQuery({
    queryKey: ['lessons-class', selectedClassId],
    queryFn: () => lessonService.list({ classId: selectedClassId, limit: 50 }),
    enabled: !!selectedClassId,
  });

  const { data: attendanceData, isLoading: loadingAttendance } = useQuery({
    queryKey: ['attendance', selectedLessonId],
    queryFn: () => attendanceService.getLessonAttendance(selectedLessonId!),
    enabled: !!selectedLessonId,
  });

  // Sincroniza o estado local com os dados do servidor sempre que chegam
  // (carga inicial ou refetch após salvar) — não deve mexer em filtro/busca/mensagens,
  // senão o refetch disparado pelo próprio save apagaria o aviso de sucesso.
  useEffect(() => {
    if (!attendanceData) return;
    const map: Record<number, AttendanceEntry> = {};
    for (const item of attendanceData.attendance) {
      map[item.student.id] = {
        participantId: item.student.id,
        status: (item.attendance?.status as any) ?? 'present',
        justification: item.attendance?.justification ?? undefined,
      };
    }
    setAttendanceMap(map);

    const staffMap: Record<number, AttendanceEntry> = {};
    for (const item of attendanceData.staffAttendance) {
      staffMap[item.staff.id] = {
        participantId: item.staff.id,
        status: (item.attendance?.status as any) ?? 'present',
        justification: item.attendance?.justification ?? undefined,
      };
    }
    setStaffAttendanceMap(staffMap);

    setStudentNotes(attendanceData.lesson.notes ?? '');
    setStaffNotes(attendanceData.lesson.staffNotes ?? '');
  }, [attendanceData]);

  // Reseta filtro/busca/mensagens quando o usuário troca de aula ou de modo de visualização
  useEffect(() => {
    setStatusFilter('all');
    setSearch('');
    setSuccess('');
    setError('');
  }, [selectedLessonId, viewMode]);

  const saveStudentMutation = useMutation({
    mutationFn: () => attendanceService.saveStudentAttendance(selectedLessonId!, Object.values(attendanceMap), studentNotes),
    onSuccess: () => {
      setSuccess('Chamada de alunos salva com sucesso!');
      setError('');
      qc.invalidateQueries({ queryKey: ['attendance', selectedLessonId] });
    },
    onError: (err) => setError(extractError(err)),
  });

  const saveStaffMutation = useMutation({
    mutationFn: () => attendanceService.saveStaffAttendance(selectedLessonId!, Object.values(staffAttendanceMap), staffNotes),
    onSuccess: () => {
      setSuccess('Chamada da equipe salva com sucesso!');
      setError('');
      qc.invalidateQueries({ queryKey: ['attendance', selectedLessonId] });
    },
    onError: (err) => setError(extractError(err)),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => attendanceService.uploadLessonAttachment(attendanceData!.lesson.uuid, file, viewMode),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance', selectedLessonId] });
      setAttachError('');
    },
    onError: (err: any) => setAttachError(err.message ?? 'Falha ao enviar anexo'),
    onSettled: () => setUploadingAttachment(false),
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentUuid: string) => attendanceService.deleteLessonAttachment(attendanceData!.lesson.uuid, attachmentUuid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attendance', selectedLessonId] }),
  });

  const handleStatusChange = (studentId: number, status: 'present' | 'absent' | 'justified') => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? { participantId: studentId, status: 'present' }), status },
    }));
  };

  const handleNoteChange = (studentId: number, justification: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? { participantId: studentId, status: 'present' }), justification },
    }));
  };

  const handleStaffStatusChange = (staffId: number, status: 'present' | 'absent' | 'justified') => {
    setStaffAttendanceMap((prev) => ({
      ...prev,
      [staffId]: { ...(prev[staffId] ?? { participantId: staffId, status: 'present' }), status },
    }));
  };

  const handleStaffNoteChange = (staffId: number, justification: string) => {
    setStaffAttendanceMap((prev) => ({
      ...prev,
      [staffId]: { ...(prev[staffId] ?? { participantId: staffId, status: 'present' }), justification },
    }));
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_SIZE) {
      setAttachError('Arquivo excede o tamanho máximo de 15MB');
      return;
    }
    setAttachError('');
    setUploadingAttachment(true);
    uploadMutation.mutate(file);
  };

  const filteredAttachments = useMemo(() => {
    return (attendanceData?.lesson.attachments ?? []).filter((att) => att.audience === viewMode);
  }, [attendanceData, viewMode]);

  const filteredAttendance = useMemo(() => {
    if (!attendanceData) return [];
    return attendanceData.attendance.filter(({ student }) => {
      const entry = attendanceMap[student.id];
      const status = entry?.status ?? 'present';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (search && !student.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [attendanceData, attendanceMap, statusFilter, search]);

  const filteredStaffAttendance = useMemo(() => {
    if (!attendanceData) return [];
    return attendanceData.staffAttendance.filter(({ staff }) => {
      const entry = staffAttendanceMap[staff.id];
      const status = entry?.status ?? 'present';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (search && !staff.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [attendanceData, staffAttendanceMap, statusFilter, search]);

  const activeSaveMutation = viewMode === 'students' ? saveStudentMutation : saveStaffMutation;

  return (
    <Box>
      <PageHeader title="Lista de Presenças" subtitle="Registre a frequência das aulas" />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={4}>
          <FormControl fullWidth size="small">
            <InputLabel>Turma</InputLabel>
            <Select value={selectedClassId} onChange={(e) => { setSelectedClassId(e.target.value); setSelectedLessonId(null); }} label="Turma">
              <MenuItem value="">Selecione a turma</MenuItem>
              {(classes?.data ?? []).map((cls: any) => (
                <MenuItem key={cls.id} value={cls.id}>{cls.name} — {cls.course_name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <FormControl fullWidth size="small" disabled={!selectedClassId}>
            <InputLabel>Aula</InputLabel>
            <Select value={selectedLessonId ?? ''} onChange={(e) => setSelectedLessonId(Number(e.target.value) || null)} label="Aula">
              <MenuItem value="">Selecione a aula</MenuItem>
              {(lessons?.data ?? []).map((lesson: Lesson) => (
                <MenuItem key={lesson.id} value={lesson.id}>
                  {formatDate(lesson.date)} — {lesson.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sm={12} md={4}>
          <ToggleButtonGroup
            value={viewMode}
            exclusive
            fullWidth
            size="small"
            onChange={(_, v) => v && setViewMode(v)}
            sx={{ height: '100%' }}
          >
            <ToggleButton value="students">
              <PersonIcon fontSize="small" sx={{ mr: 1 }} />
              Alunos
            </ToggleButton>
            <ToggleButton value="staff">
              <BadgeIcon fontSize="small" sx={{ mr: 1 }} />
              Equipe de Trabalho
            </ToggleButton>
          </ToggleButtonGroup>
        </Grid>
      </Grid>

      {loadingAttendance && <CircularProgress />}

      {attendanceData && !loadingAttendance && (
        <>
          <Stack direction="row" spacing={2} mb={2} alignItems="center" flexWrap="wrap">
            <Typography variant="h6">{attendanceData.lesson.name}</Typography>
            <StatusChip status={attendanceData.lesson.status} />
            <Typography variant="body2" color="text.secondary">{formatDate(attendanceData.lesson.date)}</Typography>
          </Stack>

          <TextField
            fullWidth
            multiline
            rows={2}
            label={viewMode === 'students' ? 'Observações da aula (Alunos)' : 'Observações da aula (Equipe de Trabalho)'}
            value={viewMode === 'students' ? studentNotes : staffNotes}
            onChange={(e) => (viewMode === 'students' ? setStudentNotes(e.target.value) : setStaffNotes(e.target.value))}
            sx={{ mb: 3 }}
          />

          <Box sx={{ mb: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }} flexWrap="wrap">
              <Typography variant="subtitle2">Anexos ({viewMode === 'students' ? 'Alunos' : 'Equipe de Trabalho'})</Typography>
              <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileSelected} accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" />
              <Button
                size="small"
                variant="outlined"
                startIcon={uploadingAttachment ? <CircularProgress size={14} /> : <UploadFileIcon />}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAttachment}
              >
                Adicionar arquivo
              </Button>
              <Typography variant="caption" color="text.secondary">(máx. 15MB)</Typography>
            </Stack>
            {attachError && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setAttachError('')}>{attachError}</Alert>}
            {filteredAttachments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">Nenhum anexo</Typography>
            ) : (
              <Stack spacing={0.5}>
                {filteredAttachments.map((att) => (
                  <Stack key={att.uuid} direction="row" alignItems="center" spacing={1}>
                    <DescriptionIcon fontSize="small" color="action" />
                    <Link href={att.url} target="_blank" rel="noopener noreferrer" variant="body2">{att.originalName}</Link>
                    <Typography variant="caption" color="text.secondary">({formatFileSize(att.size)})</Typography>
                    <IconButton size="small" color="error" onClick={() => deleteAttachmentMutation.mutate(att.uuid)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            )}
          </Box>

          <Stack direction="row" spacing={2} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder={viewMode === 'students' ? 'Buscar aluno...' : 'Buscar na equipe...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 220 }}
            />
            <ToggleButtonGroup size="small" exclusive value={statusFilter} onChange={(_, v) => v && setStatusFilter(v)}>
              <ToggleButton value="all">Todos</ToggleButton>
              <ToggleButton value="present" color="success">Presente</ToggleButton>
              <ToggleButton value="absent" color="error">Falta</ToggleButton>
              <ToggleButton value="justified" color="warning">Justif.</ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          {viewMode === 'students' ? (
            <Stack spacing={1.5} mb={3}>
              {filteredAttendance.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                  Nenhum aluno encontrado
                </Typography>
              ) : filteredAttendance.map(({ student }) => {
                const entry = attendanceMap[student.id] ?? { participantId: student.id, status: 'present' as const };
                return (
                  <Card key={student.id} variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1.5}>
                      <Stack direction="row" alignItems="center" spacing={2}>
                        <Avatar
                          src={student.photo ?? undefined}
                          sx={{ width: 72, height: 72, fontSize: 28, flexShrink: 0, cursor: student.photo ? 'pointer' : 'default' }}
                          onClick={() => student.photo && setPhotoModalSrc(student.photo)}
                        >
                          {student.name[0]}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography noWrap sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {student.name}
                          </Typography>
                          {student.whatsapp && (
                            <Link
                              href={`https://wa.me/55${student.whatsapp}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              variant="body2"
                              sx={{ display: 'block' }}
                            >
                              {student.whatsapp}
                            </Link>
                          )}
                          {student.birthDate && (
                            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.25 }}>
                              <CakeIcon sx={{ fontSize: 14 }} color="action" />
                              <Typography variant="caption" color="text.secondary">{formatDayMonth(student.birthDate)}</Typography>
                            </Stack>
                          )}
                        </Box>
                      </Stack>

                      <ToggleButtonGroup
                        value={entry.status}
                        exclusive
                        onChange={(_, v) => v && handleStatusChange(student.id, v)}
                        size="small"
                        fullWidth
                      >
                        <ToggleButton value="present" color="success">Presente</ToggleButton>
                        <ToggleButton value="absent" color="error">Falta</ToggleButton>
                        <ToggleButton value="justified" color="warning">Justif.</ToggleButton>
                      </ToggleButtonGroup>

                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Observação sobre o aluno..."
                        value={entry.justification ?? ''}
                        onChange={(e) => handleNoteChange(student.id, e.target.value)}
                      />
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          ) : (
            <Stack spacing={1.5} mb={3}>
              {filteredStaffAttendance.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                  Nenhum membro da equipe encontrado
                </Typography>
              ) : filteredStaffAttendance.map(({ staff }) => {
                const entry = staffAttendanceMap[staff.id] ?? { participantId: staff.id, status: 'present' as const };
                return (
                  <Card key={staff.id} variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={1.5}>
                      <Stack direction="row" alignItems="center" spacing={2}>
                        <Avatar
                          src={staff.photo ?? undefined}
                          sx={{ width: 72, height: 72, fontSize: 28, flexShrink: 0, cursor: staff.photo ? 'pointer' : 'default' }}
                          onClick={() => staff.photo && setPhotoModalSrc(staff.photo)}
                        >
                          {staff.name[0]}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography noWrap sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {staff.name}
                          </Typography>
                          {staff.role && (
                            <Typography variant="body2" color="text.secondary">{staff.role}</Typography>
                          )}
                          {staff.whatsapp && (
                            <Link
                              href={`https://wa.me/55${staff.whatsapp}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              variant="body2"
                              sx={{ display: 'block' }}
                            >
                              {staff.whatsapp}
                            </Link>
                          )}
                          {staff.birthDate && (
                            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.25 }}>
                              <CakeIcon sx={{ fontSize: 14 }} color="action" />
                              <Typography variant="caption" color="text.secondary">{formatDayMonth(staff.birthDate)}</Typography>
                            </Stack>
                          )}
                        </Box>
                      </Stack>

                      <ToggleButtonGroup
                        value={entry.status}
                        exclusive
                        onChange={(_, v) => v && handleStaffStatusChange(staff.id, v)}
                        size="small"
                        fullWidth
                      >
                        <ToggleButton value="present" color="success">Presente</ToggleButton>
                        <ToggleButton value="absent" color="error">Falta</ToggleButton>
                        <ToggleButton value="justified" color="warning">Justif.</ToggleButton>
                      </ToggleButtonGroup>

                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Observação sobre o membro da equipe..."
                        value={entry.justification ?? ''}
                        onChange={(e) => handleStaffNoteChange(staff.id, e.target.value)}
                      />
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          )}

          {can('attendance', 'UPDATE') && (
            <Button
              variant="contained"
              onClick={() => activeSaveMutation.mutate()}
              disabled={activeSaveMutation.isPending}
              startIcon={activeSaveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {viewMode === 'students' ? 'Salvar Chamada de Alunos' : 'Salvar Chamada da Equipe'}
            </Button>
          )}
        </>
      )}

      <Dialog open={!!photoModalSrc} onClose={() => setPhotoModalSrc(null)} maxWidth="sm">
        <Box sx={{ position: 'relative' }}>
          <IconButton onClick={() => setPhotoModalSrc(null)} sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'background.paper' }}>
            <CloseIcon />
          </IconButton>
          {photoModalSrc && <Box component="img" src={photoModalSrc} sx={{ width: '100%', display: 'block' }} />}
        </Box>
      </Dialog>
    </Box>
  );
}
