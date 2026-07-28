import React, { useState } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress, Avatar, MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { staffService } from '../../services/crud.service';
import { StaffMember } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate } from '../../utils/format';

export default function StaffPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', role: '', specialization: '', registrationNumber: '' });
  const [formError, setFormError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['staff', page, rowsPerPage, search],
    queryFn: () => staffService.list({ page: page + 1, limit: rowsPerPage, search }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: formData.name,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        role: formData.role || undefined,
        specialization: formData.specialization || undefined,
        registrationNumber: formData.registrationNumber || undefined,
      };
      if (editing) return staffService.update(editing.uuid, payload);
      return staffService.create(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => staffService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff'] }); setDeleteTarget(null); },
  });

  const handleOpen = (s?: StaffMember) => {
    setEditing(s ?? null);
    setFormData({
      name: s?.name ?? '',
      email: s?.email ?? '',
      phone: s?.phone ?? '',
      role: s?.role ?? '',
      specialization: s?.specialization ?? '',
      registrationNumber: s?.registrationNumber ?? '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const ROLES = ['Professor', 'Coordenador', 'Diretor', 'Secretário', 'Inspetor', 'Outro'];

  const columns: Column<StaffMember>[] = [
    {
      key: 'name', label: 'Nome',
      render: (r) => (
        <Stack direction="row" alignItems="center" spacing={1}>
          <Avatar src={r.photo ?? undefined} sx={{ width: 28, height: 28, fontSize: 12 }}>{r.name[0]}</Avatar>
          <span>{r.name}</span>
        </Stack>
      ),
    },
    { key: 'role', label: 'Cargo', render: (r) => r.role ?? '-' },
    { key: 'specialization', label: 'Especialização', render: (r) => r.specialization ?? '-' },
    { key: 'email', label: 'E-mail', render: (r) => r.email ?? '-' },
    { key: 'phone', label: 'Telefone', render: (r) => r.phone ?? '-', width: 140 },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 100 },
    {
      key: 'actions', label: '', width: 100, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('staff', 'UPDATE') && <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>}
          {can('staff', 'DELETE') && <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Equipe de Trabalho" subtitle={`${data?.meta.total ?? 0} membros da equipe`} action={can('staff', 'CREATE') ? { label: 'Novo Membro', onClick: () => handleOpen() } : undefined} />
      <Box sx={{ mb: 2 }}>
        <TextField placeholder="Buscar na equipe..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} size="small" sx={{ width: 300 }} />
      </Box>
      <DataTable columns={columns} rows={data?.data ?? []} loading={isLoading} total={data?.meta.total ?? 0} page={page} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }} emptyMessage="Nenhum membro da equipe encontrado" getRowKey={(r) => r.uuid} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Funcionário' : 'Novo Funcionário'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <TextField fullWidth label="E-mail" type="email" value={formData.email} onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))} sx={{ mb: 2 }} />
          <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
            <TextField label="Telefone" value={formData.phone} onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))} sx={{ flex: 1 }} />
            <TextField label="Registro" value={formData.registrationNumber} onChange={(e) => setFormData((p) => ({ ...p, registrationNumber: e.target.value }))} sx={{ flex: 1 }} />
          </Stack>
          <Stack direction="row" spacing={2}>
            <FormControl sx={{ flex: 1 }}>
              <InputLabel>Cargo</InputLabel>
              <Select value={formData.role} onChange={(e) => setFormData((p) => ({ ...p, role: e.target.value }))} label="Cargo">
                <MenuItem value="">Selecione</MenuItem>
                {ROLES.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Especialização" value={formData.specialization} onChange={(e) => setFormData((p) => ({ ...p, specialization: e.target.value }))} sx={{ flex: 1 }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name.trim()) { setFormError('Nome é obrigatório'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir o funcionário "${deleteTarget?.name}"?`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />
    </Box>
  );
}
