import React, { useState, useEffect } from 'react';
import {
  Box, Card, CardContent, TextField, Typography, Button,
  Alert, CircularProgress, Divider, Stack, Grid,
} from '@mui/material';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../../services/api';
import { ApiResponse, SchoolConfig } from '../../types';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';

export default function SettingsPage() {
  const [formData, setFormData] = useState<Partial<SchoolConfig>>({});
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['school-config'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<SchoolConfig>>('/api/v1/config');
      return res.data.data;
    },
  });

  useEffect(() => {
    if (data) setFormData(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () => api.put('/api/v1/config', formData),
    onSuccess: () => { setSuccess('Configurações salvas com sucesso!'); setError(''); },
    onError: (err) => { setError(extractError(err)); setSuccess(''); },
  });

  const set = (field: keyof SchoolConfig) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFormData((p) => ({ ...p, [field]: e.target.value }));

  if (isLoading) return <CircularProgress />;

  return (
    <Box>
      <PageHeader title="Configurações da Escola" subtitle="Dados institucionais e preferências do sistema" />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={600} mb={2}>Dados Institucionais</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Nome da escola" value={formData.schoolName ?? ''} onChange={set('schoolName')} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="CNPJ" value={formData.cnpj ?? ''} onChange={set('cnpj')} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Telefone" value={formData.phone ?? ''} onChange={set('phone')} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="E-mail institucional" value={formData.email ?? ''} onChange={set('email')} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Endereço" value={formData.address ?? ''} onChange={set('address')} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField fullWidth label="Cidade" value={formData.city ?? ''} onChange={set('city')} />
            </Grid>
            <Grid item xs={12} sm={2}>
              <TextField fullWidth label="UF" value={formData.state ?? ''} onChange={set('state')} inputProps={{ maxLength: 2 }} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="CEP" value={formData.zipCode ?? ''} onChange={set('zipCode')} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={600} mb={2}>Configurações Acadêmicas</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="Ano letivo" value={formData.academicYear ?? ''} onChange={set('academicYear')} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="Frequência mínima (%)" type="number" value={formData.minAttendancePercent ?? 75} onChange={set('minAttendancePercent')} inputProps={{ min: 0, max: 100 }} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth label="Nota mínima de aprovação" type="number" value={formData.passingGrade ?? 5} onChange={set('passingGrade')} inputProps={{ min: 0, max: 10 }} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Stack direction="row" justifyContent="flex-end">
        <Button variant="contained" size="large" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} startIcon={saveMutation.isPending ? <CircularProgress size={18} color="inherit" /> : undefined}>
          Salvar Configurações
        </Button>
      </Stack>
    </Box>
  );
}
