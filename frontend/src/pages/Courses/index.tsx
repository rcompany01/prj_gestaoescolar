import React, { useState } from 'react';
import {
  Box, TextField, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  IconButton, Tooltip, Stack, Alert, CircularProgress,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { courseService } from '../../services/crud.service';
import { Course } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate } from '../../utils/format';

export default function CoursesPage() {
  const { can } = useAuth();
  const qc = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [formError, setFormError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['courses', page, rowsPerPage, search],
    queryFn: () => courseService.list({ page: page + 1, limit: rowsPerPage, search }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return courseService.update(editing.uuid, formData);
      return courseService.create(formData);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['courses'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => courseService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['courses'] }); setDeleteTarget(null); },
  });

  const handleOpen = (course?: Course) => {
    setEditing(course ?? null);
    setFormData({ name: course?.name ?? '', description: course?.description ?? '' });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); setFormData({ name: '', description: '' }); };

  const columns: Column<Course>[] = [
    { key: 'name', label: 'Nome' },
    { key: 'description', label: 'Descrição', render: (r) => r.description ?? '-' },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 120 },
    { key: 'createdAt', label: 'Criado em', render: (r) => formatDate(r.createdAt), width: 120 },
    {
      key: 'actions', label: '', width: 100, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('courses', 'UPDATE') && (
            <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>
          )}
          {can('courses', 'DELETE') && (
            <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Cursos"
        subtitle={`${data?.meta.total ?? 0} cursos cadastrados`}
        action={can('courses', 'CREATE') ? { label: 'Novo Curso', onClick: () => handleOpen() } : undefined}
      />

      <Box sx={{ mb: 2 }}>
        <TextField placeholder="Buscar cursos..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} size="small" sx={{ width: 300 }} />
      </Box>

      <DataTable
        columns={columns}
        rows={data?.data ?? []}
        loading={isLoading}
        total={data?.meta.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }}
        emptyMessage="Nenhum curso encontrado"
        getRowKey={(r) => r.uuid}
      />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Curso' : 'Novo Curso'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <TextField fullWidth label="Descrição" value={formData.description} onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))} multiline rows={3} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={() => { if (!formData.name.trim()) { setFormError('Nome é obrigatório'); return; } saveMutation.mutate(); }}
            disabled={saveMutation.isPending}
            startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        message={`Excluir o curso "${deleteTarget?.name}"? Esta ação não pode ser desfeita.`}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteMutation.isPending}
        severity="error"
        confirmLabel="Excluir"
      />
    </Box>
  );
}
