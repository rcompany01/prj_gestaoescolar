import React, { useState } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress,
  MenuItem, Select, FormControl, InputLabel, Grid,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ChecklistIcon from '@mui/icons-material/Checklist';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lessonService, classService } from '../../services/crud.service';
import { Lesson } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate, getStatusLabel, isoToBrDate, brToIsoDate } from '../../utils/format';

export default function LessonsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [filterClassId, setFilterClassId] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Lesson | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null);
  const [formData, setFormData] = useState({ name: '', classId: '', instructorName: '', date: '', dateDisplay: '', type: 'presencial', status: 'scheduled', notes: '' });
  const [formError, setFormError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['lessons', page, rowsPerPage, filterClassId],
    queryFn: () => lessonService.list({ page: page + 1, limit: rowsPerPage, classId: filterClassId || undefined }),
  });

  const { data: classes } = useQuery({
    queryKey: ['classes-select'],
    queryFn: () => classService.list({ limit: 200 }),
    enabled: dialogOpen || true,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: formData.name,
        classId: Number(formData.classId),
        instructorName: formData.instructorName || undefined,
        date: formData.dateDisplay ? brToIsoDate(formData.dateDisplay) : '',
        type: formData.type,
        status: formData.status,
        notes: formData.notes || undefined,
      };
      if (editing) return lessonService.update(editing.uuid, payload);
      return lessonService.create(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['lessons'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => lessonService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['lessons'] }); setDeleteTarget(null); },
  });

  const handleOpen = (lesson?: Lesson) => {
    setEditing(lesson ?? null);
    const isoDate = lesson?.date?.slice(0, 10) ?? '';
    setFormData({
      name: lesson?.name ?? '',
      classId: lesson?.classId ? String(lesson.classId) : '',
      instructorName: lesson?.instructorName ?? '',
      date: isoDate,
      dateDisplay: isoToBrDate(isoDate),
      type: lesson?.type ?? 'presencial',
      status: lesson?.status ?? 'scheduled',
      notes: lesson?.notes ?? '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const columns: Column<Lesson>[] = [
    { key: 'name', label: 'Aula' },
    { key: 'className', label: 'Turma', render: (r) => (r as any).className ?? '-' },
    { key: 'date', label: 'Data', render: (r) => formatDate(r.date), width: 110 },
    { key: 'type', label: 'Tipo', render: (r) => getStatusLabel(r.type), width: 110 },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 110 },
    {
      key: 'actions', label: '', width: 130, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('attendance', 'UPDATE') && (
            <Tooltip title="Chamada">
              <IconButton size="small" color="primary" onClick={() => navigate('/attendance', { state: { lessonId: row.id } })}>
                <ChecklistIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {can('lessons', 'UPDATE') && <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>}
          {can('lessons', 'DELETE') && <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Aulas" subtitle={`${data?.meta?.total ?? 0} aulas`} action={can('lessons', 'CREATE') ? { label: 'Nova Aula', onClick: () => handleOpen() } : undefined} />
      <Box sx={{ mb: 2 }}>
        <FormControl size="small" sx={{ width: 280 }}>
          <InputLabel>Filtrar por turma</InputLabel>
          <Select value={filterClassId} onChange={(e) => { setFilterClassId(e.target.value); setPage(0); }} label="Filtrar por turma">
            <MenuItem value="">Todas as turmas</MenuItem>
            {(classes?.data ?? []).map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>
      <DataTable columns={columns} rows={data?.data ?? []} loading={isLoading} total={data?.meta?.total ?? 0} page={page} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }} emptyMessage="Nenhuma aula encontrada" getRowKey={(r) => r.uuid} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Aula' : 'Nova Aula'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome da aula *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Turma *</InputLabel>
            <Select value={formData.classId} onChange={(e) => setFormData((p) => ({ ...p, classId: e.target.value }))} label="Turma *">
              {(classes?.data ?? []).map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField fullWidth label="Instrutor" value={formData.instructorName} onChange={(e) => setFormData((p) => ({ ...p, instructorName: e.target.value }))} sx={{ mb: 2 }} placeholder="Nome do instrutor" />
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Data *" value={formData.dateDisplay} onChange={(e) => { const val = e.target.value; setFormData((p) => ({ ...p, dateDisplay: val, date: brToIsoDate(val) })); }} placeholder="DD/MM/YYYY" />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Modalidade</InputLabel>
                <Select value={formData.type} onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))} label="Modalidade">
                  <MenuItem value="presencial">Presencial</MenuItem>
                  <MenuItem value="online">Online</MenuItem>
                  <MenuItem value="hybrid">Híbrido</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Status</InputLabel>
            <Select value={formData.status} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))} label="Status">
              <MenuItem value="scheduled">Agendada</MenuItem>
              <MenuItem value="completed">Concluída</MenuItem>
              <MenuItem value="cancelled">Cancelada</MenuItem>
            </Select>
          </FormControl>
          <TextField fullWidth label="Observações" multiline rows={2} value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name || !formData.classId || !formData.date) { setFormError('Nome, turma e data são obrigatórios'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir a aula "${deleteTarget?.name}"?`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />
    </Box>
  );
}
