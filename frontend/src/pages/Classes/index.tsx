import React, { useState } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress,
  MenuItem, Select, FormControl, InputLabel, List, ListItem, ListItemText,
  ListItemAvatar, Avatar, Typography, Divider,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import GroupIcon from '@mui/icons-material/Group';
import PersonIcon from '@mui/icons-material/Person';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import RestoreIcon from '@mui/icons-material/Restore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { classService, courseService, studentService } from '../../services/crud.service';
import { extractError } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { brToIsoDate, formatDate } from '../../utils/format';

interface ClassRow {
  id: number;
  uuid: string;
  name: string;
  courseName?: string;
  courseId: number;
  year: number;
  semester?: number;
  status: string;
  studentCount?: number;
}

export default function ClassesPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClassRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassRow | null>(null);
  const [formData, setFormData] = useState({ name: '', courseId: '', year: new Date().getFullYear(), semester: 1 });
  const [formError, setFormError] = useState('');
  const [manageTarget, setManageTarget] = useState<ClassRow | null>(null);
  const [studentToAdd, setStudentToAdd] = useState('');
  const [manageError, setManageError] = useState('');
  const [dropoutTarget, setDropoutTarget] = useState<any | null>(null);
  const [dropoutDateDisplay, setDropoutDateDisplay] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['classes', page, rowsPerPage, search],
    queryFn: () => classService.list({ page: page + 1, limit: rowsPerPage, search }),
  });

  const { data: courses } = useQuery({
    queryKey: ['courses-select'],
    queryFn: () => courseService.list({ limit: 200, status: 'active' }),
    enabled: dialogOpen,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: formData.name, courseId: Number(formData.courseId), year: formData.year, semester: formData.semester };
      if (editing) return classService.update(editing.uuid, payload);
      return classService.create(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['classes'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => classService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['classes'] }); setDeleteTarget(null); },
  });

  const { data: enrolledStudents, isLoading: loadingEnrolled } = useQuery({
    queryKey: ['class-students', manageTarget?.uuid],
    queryFn: () => classService.custom<any[]>('GET', `/${manageTarget!.uuid}/students`),
    enabled: !!manageTarget,
  });

  const { data: allStudents } = useQuery({
    queryKey: ['students-all'],
    queryFn: () => studentService.list({ limit: 500 }),
    enabled: !!manageTarget,
  });

  const enrollMutation = useMutation({
    mutationFn: (studentUuid: string) => studentService.custom('POST', `/${studentUuid}/enroll`, { classId: manageTarget!.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-students', manageTarget?.uuid] });
      qc.invalidateQueries({ queryKey: ['classes'] });
      setStudentToAdd('');
      setManageError('');
    },
    onError: (err) => setManageError(extractError(err)),
  });

  const unenrollMutation = useMutation({
    mutationFn: (studentUuid: string) => classService.custom('DELETE', `/${manageTarget!.uuid}/students/${studentUuid}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-students', manageTarget?.uuid] });
      qc.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  const dropoutMutation = useMutation({
    mutationFn: (date: string) => classService.custom('PUT', `/${manageTarget!.uuid}/students/${dropoutTarget!.uuid}/dropout`, { date }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-students', manageTarget?.uuid] });
      setDropoutTarget(null);
      setDropoutDateDisplay('');
      setManageError('');
    },
    onError: (err) => setManageError(extractError(err)),
  });

  const reactivateMutation = useMutation({
    mutationFn: (studentUuid: string) => classService.custom('PUT', `/${manageTarget!.uuid}/students/${studentUuid}/dropout`, { date: null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['class-students', manageTarget?.uuid] });
      setManageError('');
    },
    onError: (err) => setManageError(extractError(err)),
  });

  const availableStudents = (allStudents?.data ?? []).filter(
    (s: any) => !(enrolledStudents ?? []).some((e: any) => e.uuid === s.uuid)
  );

  const handleCloseManage = () => { setManageTarget(null); setStudentToAdd(''); setManageError(''); setDropoutTarget(null); setDropoutDateDisplay(''); };

  const handleOpen = (cls?: ClassRow) => {
    setEditing(cls ?? null);
    setFormData({
      name: cls?.name ?? '',
      courseId: cls?.courseId ? String(cls.courseId) : '',
      year: cls?.year ?? new Date().getFullYear(),
      semester: cls?.semester ?? 1,
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const columns: Column<ClassRow>[] = [
    { key: 'name', label: 'Turma' },
    { key: 'courseName', label: 'Curso', render: (r) => r.courseName ?? '-' },
    { key: 'year', label: 'Ano', width: 80 },
    { key: 'semester', label: 'Semestre', render: (r) => r.semester ? `${r.semester}º` : '-', width: 90 },
    { key: 'studentCount', label: 'Alunos', render: (r) => r.studentCount ?? 0, width: 80 },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 100 },
    {
      key: 'actions', label: '', width: 130, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('students', 'UPDATE') && <Tooltip title="Alunos"><IconButton size="small" color="primary" onClick={() => setManageTarget(row)}><GroupIcon fontSize="small" /></IconButton></Tooltip>}
          {can('classes', 'UPDATE') && <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>}
          {can('classes', 'DELETE') && <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Turmas" subtitle={`${data?.meta.total ?? 0} turmas`} action={can('classes', 'CREATE') ? { label: 'Nova Turma', onClick: () => handleOpen() } : undefined} />
      <Box sx={{ mb: 2 }}>
        <TextField placeholder="Buscar turmas..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} size="small" sx={{ width: 300 }} />
      </Box>
      <DataTable columns={columns} rows={data?.data ?? []} loading={isLoading} total={data?.meta.total ?? 0} page={page} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }} emptyMessage="Nenhuma turma encontrada" getRowKey={(r) => r.uuid} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Turma' : 'Nova Turma'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome da turma *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Curso *</InputLabel>
            <Select value={formData.courseId} onChange={(e) => setFormData((p) => ({ ...p, courseId: e.target.value }))} label="Curso *">
              {(courses?.data ?? []).map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Stack direction="row" spacing={2}>
            <TextField label="Ano *" type="number" value={formData.year} onChange={(e) => setFormData((p) => ({ ...p, year: Number(e.target.value) }))} sx={{ flex: 1 }} inputProps={{ min: 2000, max: 2100 }} />
            <FormControl sx={{ flex: 1 }}>
              <InputLabel>Semestre</InputLabel>
              <Select value={formData.semester} onChange={(e) => setFormData((p) => ({ ...p, semester: Number(e.target.value) }))} label="Semestre">
                <MenuItem value={1}>1º Semestre</MenuItem>
                <MenuItem value={2}>2º Semestre</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name || !formData.courseId) { setFormError('Nome e curso são obrigatórios'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir a turma "${deleteTarget?.name}"?`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />

      <Dialog open={!!manageTarget} onClose={handleCloseManage} maxWidth="sm" fullWidth>
        <DialogTitle>Alunos da turma: {manageTarget?.name}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {manageError && <Alert severity="error" sx={{ mb: 2 }}>{manageError}</Alert>}

          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Adicionar aluno</InputLabel>
              <Select value={studentToAdd} onChange={(e) => setStudentToAdd(e.target.value)} label="Adicionar aluno">
                {availableStudents.length === 0 && <MenuItem value="" disabled>Nenhum aluno disponível</MenuItem>}
                {availableStudents.map((s: any) => (
                  <MenuItem key={s.uuid} value={s.uuid}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              variant="contained"
              disabled={!studentToAdd || enrollMutation.isPending}
              onClick={() => enrollMutation.mutate(studentToAdd)}
              startIcon={enrollMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              Adicionar
            </Button>
          </Stack>

          <Divider sx={{ mb: 1 }} />

          {loadingEnrolled ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={24} /></Box>
          ) : (enrolledStudents ?? []).length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
              Nenhum aluno matriculado nesta turma
            </Typography>
          ) : (
            <List dense>
              {(enrolledStudents ?? []).map((s: any) => (
                <ListItem
                  key={s.uuid}
                  secondaryAction={
                    s.dropoutDate ? (
                      <Tooltip title="Reativar matrícula">
                        <IconButton edge="end" size="small" color="success" onClick={() => reactivateMutation.mutate(s.uuid)} disabled={reactivateMutation.isPending}>
                          <RestoreIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    ) : (
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Marcar desistência">
                          <IconButton edge="end" size="small" color="warning" onClick={() => { setDropoutTarget(s); setDropoutDateDisplay(''); }}>
                            <PersonOffIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Remover da turma">
                          <IconButton edge="end" size="small" color="error" onClick={() => unenrollMutation.mutate(s.uuid)} disabled={unenrollMutation.isPending}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    )
                  }
                >
                  <ListItemAvatar>
                    <Avatar sx={{ width: 32, height: 32 }} src={s.photo ?? undefined}><PersonIcon fontSize="small" /></Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <span>{s.name}</span>
                        {s.dropoutDate && <StatusChip status="dropout" />}
                      </Stack>
                    }
                    secondary={s.dropoutDate ? `Desistente em ${formatDate(s.dropoutDate)}` : (s.whatsapp ?? undefined)}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloseManage}>Fechar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!dropoutTarget} onClose={() => setDropoutTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Marcar desistência: {dropoutTarget?.name}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            O aluno deixará de aparecer nas listas de chamada desta turma, permanecendo matriculado com o status "Desistente".
          </Typography>
          <TextField
            fullWidth
            label="Data da desistência *"
            value={dropoutDateDisplay}
            onChange={(e) => setDropoutDateDisplay(e.target.value)}
            placeholder="DD/MM/YYYY"
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDropoutTarget(null)}>Cancelar</Button>
          <Button
            variant="contained"
            color="warning"
            disabled={!brToIsoDate(dropoutDateDisplay) || dropoutMutation.isPending}
            onClick={() => dropoutMutation.mutate(brToIsoDate(dropoutDateDisplay))}
            startIcon={dropoutMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
