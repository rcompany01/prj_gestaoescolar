import React, { useState } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, Alert, CircularProgress, Avatar,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import KeyIcon from '@mui/icons-material/Key';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userService } from '../../services/crud.service';
import { User } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError, api } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate, formatDateTime } from '../../utils/format';

export default function UsersPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pwDialogOpen, setPwDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [newPassword, setNewPassword] = useState('');
  const [pwTarget, setPwTarget] = useState<User | null>(null);
  const [formError, setFormError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['users', page, rowsPerPage, search],
    queryFn: () => userService.list({ page: page + 1, limit: rowsPerPage, search }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return userService.update(editing.uuid, { name: formData.name, email: formData.email });
      return userService.create({ name: formData.name, email: formData.email, password: formData.password });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const pwMutation = useMutation({
    mutationFn: () => api.patch(`/api/v1/users/${pwTarget!.uuid}/password`, { newPassword }),
    onSuccess: () => { setPwDialogOpen(false); setPwTarget(null); setNewPassword(''); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => userService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setDeleteTarget(null); },
  });

  const handleOpen = (user?: User) => {
    setEditing(user ?? null);
    setFormData({ name: user?.name ?? '', email: user?.email ?? '', password: '' });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const columns: Column<User>[] = [
    {
      key: 'name', label: 'Nome',
      render: (r) => (
        <Stack direction="row" alignItems="center" spacing={1}>
          <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>{r.name[0]}</Avatar>
          <span>{r.name}</span>
        </Stack>
      ),
    },
    { key: 'email', label: 'E-mail' },
    { key: 'roleNames', label: 'Perfis', render: (r) => r.roleNames ?? '-' },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 100 },
    { key: 'lastLogin', label: 'Último login', render: (r) => formatDateTime(r.lastLogin), width: 160 },
    {
      key: 'actions', label: '', width: 120, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('users', 'UPDATE') && (
            <Tooltip title="Alterar senha">
              <IconButton size="small" onClick={() => { setPwTarget(row); setNewPassword(''); setFormError(''); setPwDialogOpen(true); }}>
                <KeyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {can('users', 'UPDATE') && (
            <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>
          )}
          {can('users', 'DELETE') && (
            <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Usuários" subtitle={`${data?.meta.total ?? 0} usuários`} action={can('users', 'CREATE') ? { label: 'Novo Usuário', onClick: () => handleOpen() } : undefined} />
      <Box sx={{ mb: 2 }}>
        <TextField placeholder="Buscar usuários..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} size="small" sx={{ width: 300 }} />
      </Box>
      <DataTable columns={columns} rows={data?.data ?? []} loading={isLoading} total={data?.meta.total ?? 0} page={page} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }} emptyMessage="Nenhum usuário encontrado" getRowKey={(r) => r.uuid} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Usuário' : 'Novo Usuário'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <TextField fullWidth label="E-mail *" type="email" value={formData.email} onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))} sx={{ mb: 2 }} />
          {!editing && <TextField fullWidth label="Senha *" type="password" value={formData.password} onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))} />}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name || !formData.email) { setFormError('Nome e e-mail são obrigatórios'); return; } if (!editing && !formData.password) { setFormError('Senha é obrigatória'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={pwDialogOpen} onClose={() => setPwDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Alterar senha de {pwTarget?.name}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nova senha *" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} helperText="Mínimo 8 caracteres" />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPwDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (newPassword.length < 8) { setFormError('Mínimo 8 caracteres'); return; } pwMutation.mutate(); }} disabled={pwMutation.isPending}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir o usuário "${deleteTarget?.name}"?`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />
    </Box>
  );
}
