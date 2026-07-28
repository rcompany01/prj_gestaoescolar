import React, { useState } from 'react';
import { Box, TextField, Grid, Chip, Tooltip, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { ApiResponse, AuditLog } from '../../types';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import { formatDateTime } from '../../utils/format';

export default function AuditPage() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['audit', page, rowsPerPage, action, entityType],
    queryFn: async () => {
      const res = await api.get<ApiResponse<AuditLog[]>>('/audit', {
        params: { page: page + 1, limit: rowsPerPage, action: action || undefined, entityType: entityType || undefined },
      });
      return { data: res.data.data ?? [], meta: res.data.meta! };
    },
  });

  const ACTION_COLOR: Record<string, 'default' | 'success' | 'error' | 'warning' | 'info'> = {
    CREATE: 'success', UPDATE: 'info', DELETE: 'error', LOGIN: 'default', LOGOUT: 'default',
    PERMISSION_CHANGE: 'warning', BACKUP_CREATE: 'info', BACKUP_RESTORE: 'warning',
  };

  const columns: Column<AuditLog>[] = [
    { key: 'createdAt', label: 'Data/Hora', render: (r) => formatDateTime(r.createdAt), width: 160 },
    { key: 'userName', label: 'Usuário', render: (r) => r.userName ?? '-' },
    {
      key: 'action', label: 'Ação', width: 140,
      render: (r) => <Chip label={r.action} size="small" color={ACTION_COLOR[r.action] ?? 'default'} variant="outlined" />,
    },
    { key: 'entityType', label: 'Entidade', render: (r) => r.entityType, width: 130 },
    { key: 'entityId', label: 'ID', render: (r) => r.entityId ?? '-', width: 80 },
    {
      key: 'details', label: 'Detalhes',
      render: (r) => r.details ? (
        <Tooltip title={r.details}>
          <Typography variant="body2" noWrap sx={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {r.details}
          </Typography>
        </Tooltip>
      ) : '-',
    },
    { key: 'ipAddress', label: 'IP', render: (r) => r.ipAddress ?? '-', width: 130 },
  ];

  return (
    <Box>
      <PageHeader title="Auditoria" subtitle="Histórico de ações do sistema" />

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={4}>
          <TextField fullWidth size="small" placeholder="Filtrar por ação..." value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField fullWidth size="small" placeholder="Filtrar por entidade..." value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(0); }} />
        </Grid>
      </Grid>

      <DataTable
        columns={columns}
        rows={data?.data ?? []}
        loading={isLoading}
        total={data?.meta.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }}
        emptyMessage="Nenhum registro de auditoria"
        getRowKey={(r) => r.id}
      />
    </Box>
  );
}
