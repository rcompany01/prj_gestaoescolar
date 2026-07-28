import React, { useState } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress, MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import LoginIcon from '@mui/icons-material/Login';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { tenantService } from '../../services/crud.service';
import { Tenant } from '../../types';
import { extractError } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate } from '../../utils/format';

export default function TenantsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { enterTenant } = useAuth();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [formData, setFormData] = useState({ name: '', plan: 'basic' });
  const [formError, setFormError] = useState('');
  const [enteringUuid, setEnteringUuid] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['tenants', page, rowsPerPage, search],
    queryFn: () => tenantService.list({ page: page + 1, limit: rowsPerPage }),
    placeholderData: { data: [], meta: { total: 0, page: 1 } },
    staleTime: 0,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return tenantService.update(editing.uuid, formData);
      return tenantService.create(formData);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => tenantService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); setDeleteTarget(null); },
  });

  const handleOpen = (tenant?: Tenant) => {
    setEditing(tenant ?? null);
    setFormData({ name: tenant?.name ?? '', plan: tenant?.plan ?? 'basic' });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const handleEnter = async (tenant: Tenant) => {
    setEnteringUuid(tenant.uuid);
    try {
      await enterTenant(tenant.uuid);
      navigate('/dashboard');
    } catch (err) {
      setFormError(extractError(err));
    } finally {
      setEnteringUuid(null);
    }
  };

  const columns: Column<Tenant>[] = [
    { key: 'name', label: 'Nome' },
    { key: 'slug', label: 'Slug', render: (r) => <code>{r.slug}</code> },
    { key: 'plan', label: 'Plano', render: (r) => r.plan.charAt(0).toUpperCase() + r.plan.slice(1), width: 100 },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 100 },
    { key: 'createdAt', label: 'Criado em', render: (r) => formatDate(r.createdAt), width: 120 },
    {
      key: 'actions', label: '', width: 140, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          <Tooltip title="Acessar escola">
            <IconButton size="small" color="primary" onClick={() => handleEnter(row)} disabled={enteringUuid === row.uuid}>
              {enteringUuid === row.uuid ? <CircularProgress size={16} /> : <LoginIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
          <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>
          <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
        </Stack>
      ),
    },
  ];

  const safeData = data && typeof data === 'object' ? data : { data: [], meta: { total: 0 } };

  return (
    <Box>
      <PageHeader title="Escolas" subtitle={`${safeData?.meta?.total ?? 0} escolas cadastradas`} action={{ label: 'Nova Escola', onClick: () => handleOpen() }} />

      <DataTable
        columns={columns}
        rows={Array.isArray(safeData?.data) ? safeData.data : []}
        loading={isLoading}
        total={safeData?.meta?.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }}
        emptyMessage="Nenhuma escola encontrada"
        getRowKey={(r) => r.uuid}
      />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Escola' : 'Nova Escola'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome da escola *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <FormControl fullWidth size="small">
            <InputLabel>Plano</InputLabel>
            <Select value={formData.plan} onChange={(e) => setFormData((p) => ({ ...p, plan: e.target.value }))} label="Plano">
              <MenuItem value="basic">Básico</MenuItem>
              <MenuItem value="standard">Standard</MenuItem>
              <MenuItem value="premium">Premium</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name.trim()) { setFormError('Nome é obrigatório'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir a escola "${deleteTarget?.name}"? Todos os dados serão removidos.`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />
    </Box>
  );
}
