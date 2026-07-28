import React, { useState } from 'react';
import {
  Box, Card, CardContent, Typography, Button, List, ListItem,
  ListItemText, ListItemSecondaryAction, IconButton, Tooltip,
  Alert, CircularProgress, Stack, Divider,
} from '@mui/material';
import BackupIcon from '@mui/icons-material/Backup';
import DownloadIcon from '@mui/icons-material/Download';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { ApiResponse, BackupFile } from '../../types';
import PageHeader from '../../components/common/PageHeader';
import { extractError } from '../../services/api';
import { formatDateTime } from '../../utils/format';

export default function BackupPage() {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['backups'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<BackupFile[]>>('/backup');
      return res.data.data ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post('/backup');
    },
    onSuccess: () => { setSuccess('Backup criado com sucesso!'); setError(''); qc.invalidateQueries({ queryKey: ['backups'] }); },
    onError: (err) => { setError(extractError(err)); setSuccess(''); },
  });

  return (
    <Box>
      <PageHeader title="Backup" subtitle="Gerencie os backups do sistema" />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

      <Stack direction="row" spacing={2} mb={3}>
        <Button
          variant="contained"
          startIcon={createMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <BackupIcon />}
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending}
        >
          Criar Backup Agora
        </Button>
      </Stack>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" fontWeight={600} mb={2}>Backups Disponíveis</Typography>
          {isLoading ? (
            <CircularProgress />
          ) : (data?.length ?? 0) === 0 ? (
            <Typography color="text.secondary">Nenhum backup encontrado</Typography>
          ) : (
            <List disablePadding>
              {data?.map((backup, i) => (
                <React.Fragment key={backup.filename}>
                  {i > 0 && <Divider />}
                  <ListItem>
                    <ListItemText
                      primary={backup.filename}
                      secondary={`${backup.sizeMB} MB — ${formatDateTime(backup.createdAt)}`}
                    />
                    <ListItemSecondaryAction>
                      <Tooltip title="Download">
                        <IconButton
                          href={`/api/v1/system/backup/${backup.filename}/download`}
                          target="_blank"
                          component="a"
                        >
                          <DownloadIcon />
                        </IconButton>
                      </Tooltip>
                    </ListItemSecondaryAction>
                  </ListItem>
                </React.Fragment>
              ))}
            </List>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
