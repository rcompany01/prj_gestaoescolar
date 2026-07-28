import React, { useState, useEffect } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress,
  Table, TableHead, TableBody, TableRow, TableCell, Checkbox, Typography,
  Accordion, AccordionSummary, AccordionDetails, Chip, Paper,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SecurityIcon from '@mui/icons-material/Security';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { roleService } from '../../services/crud.service';
import { permissionService } from '../../services/permission.service';
import { Role, Module } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export default function RolesPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [permDialogOpen, setPermDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [permTarget, setPermTarget] = useState<Role | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [selectedPerms, setSelectedPerms] = useState<{ resourceId: number; actionId: number }[]>([]);
  const [formError, setFormError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['roles', page, rowsPerPage],
    queryFn: () => roleService.list({ page: page + 1, limit: rowsPerPage }),
  });

  const { data: modules } = useQuery({
    queryKey: ['modules-perms'],
    queryFn: () => permissionService.getModules(),
    enabled: permDialogOpen,
  });

  const { data: rolePerms } = useQuery({
    queryKey: ['role-permissions', permTarget?.uuid],
    queryFn: () => permissionService.getRolePermissions(permTarget!.uuid),
    enabled: !!permTarget && permDialogOpen,
  });

  useEffect(() => {
    if (rolePerms) {
      setSelectedPerms(rolePerms.map((p) => ({ resourceId: p.resourceId, actionId: p.actionId })));
    }
  }, [rolePerms]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return roleService.update(editing.uuid, formData);
      return roleService.create(formData);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const permMutation = useMutation({
    mutationFn: () => permissionService.setRolePermissions(permTarget!.uuid, selectedPerms),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['role-permissions'] }); setPermDialogOpen(false); },
    onError: (err) => setFormError(extractError(err)),
  });

  const cloneMutation = useMutation({
    mutationFn: (role: Role) => permissionService.cloneRole(role.uuid, `${role.name} (Cópia)`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => roleService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['roles'] }); setDeleteTarget(null); },
  });

  const handleOpen = (role?: Role) => {
    setEditing(role ?? null);
    setFormData({ name: role?.name ?? '', description: role?.description ?? '' });
    setFormError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); };

  const openPermissions = (role: Role) => {
    setPermTarget(role);
    setSelectedPerms([]);
    setFormError('');
    setPermDialogOpen(true);
  };

  const togglePerm = (resourceId: number, actionId: number) => {
    setSelectedPerms((prev) => {
      const exists = prev.some((p) => p.resourceId === resourceId && p.actionId === actionId);
      if (exists) return prev.filter((p) => !(p.resourceId === resourceId && p.actionId === actionId));
      return [...prev, { resourceId, actionId }];
    });
  };

  const hasPerm = (resourceId: number, actionId: number) =>
    selectedPerms.some((p) => p.resourceId === resourceId && p.actionId === actionId);

  const columns: Column<Role>[] = [
    { key: 'name', label: 'Perfil' },
    { key: 'description', label: 'Descrição', render: (r) => r.description ?? '-' },
    {
      key: 'actions', label: '', width: 150, align: 'right',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          {can('roles', 'UPDATE') && (
            <Tooltip title="Permissões">
              <IconButton size="small" color="primary" onClick={() => openPermissions(row)}>
                <SecurityIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {can('roles', 'CREATE') && (
            <Tooltip title="Clonar">
              <IconButton size="small" onClick={() => cloneMutation.mutate(row)}>
                <ContentCopyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {can('roles', 'UPDATE') && <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>}
          {can('roles', 'DELETE') && <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader title="Perfis de Acesso" subtitle={`${data?.meta?.total ?? 0} perfis`} action={can('roles', 'CREATE') ? { label: 'Novo Perfil', onClick: () => handleOpen() } : undefined} />
      <DataTable columns={columns} rows={data?.data ?? []} loading={isLoading} total={data?.meta?.total ?? 0} page={page} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }} emptyMessage="Nenhum perfil encontrado" getRowKey={(r) => r.uuid} />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Perfil' : 'Novo Perfil'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <TextField fullWidth label="Nome *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <TextField fullWidth label="Descrição" multiline rows={2} value={formData.description} onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button variant="contained" onClick={() => { if (!formData.name.trim()) { setFormError('Nome é obrigatório'); return; } saveMutation.mutate(); }} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={permDialogOpen} onClose={() => setPermDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Permissões — {permTarget?.name}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          {(modules as Module[] ?? []).map((mod) => (
            <Accordion key={mod.id} defaultExpanded>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography fontWeight={600}>{mod.name}</Typography>
              </AccordionSummary>
              <AccordionDetails>
                {(mod.resources ?? []).map((res) => (
                  <Box key={res.id} sx={{ mb: 2 }}>
                    <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5 }}>
                      {res.name}
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={1}>
                      {(res.actions ?? []).map((action) => (
                        <Chip
                          key={action.id}
                          label={action.name}
                          size="small"
                          variant={hasPerm(res.id, action.id) ? 'filled' : 'outlined'}
                          color={hasPerm(res.id, action.id) ? 'primary' : 'default'}
                          onClick={() => togglePerm(res.id, action.id)}
                          clickable
                        />
                      ))}
                    </Stack>
                  </Box>
                ))}
              </AccordionDetails>
            </Accordion>
          ))}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPermDialogOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => permMutation.mutate()} disabled={permMutation.isPending} startIcon={permMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Salvar Permissões</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} message={`Excluir o perfil "${deleteTarget?.name}"?`} onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteTarget(null)} loading={deleteMutation.isPending} severity="error" confirmLabel="Excluir" />
    </Box>
  );
}
