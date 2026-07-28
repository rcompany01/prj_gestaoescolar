import React, { useState } from 'react';
import {
  Box, Card, CardContent, TextField, Typography, Button,
  Alert, CircularProgress, Avatar, Stack, Grid, Divider,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { api } from '../../services/api';
import { extractError } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/common/PageHeader';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError] = useState('');

  const updateMutation = useMutation({
    mutationFn: () => api.put('/api/v1/me/profile', { name }),
    onSuccess: () => { setProfileSuccess('Perfil atualizado!'); setProfileError(''); refreshUser(); },
    onError: (err) => { setProfileError(extractError(err)); setProfileSuccess(''); },
  });

  const pwMutation = useMutation({
    mutationFn: () => api.put('/api/v1/me/password', { currentPassword: currentPw, newPassword: newPw }),
    onSuccess: () => { setPwSuccess('Senha alterada com sucesso!'); setPwError(''); setCurrentPw(''); setNewPw(''); setConfirmPw(''); },
    onError: (err) => { setPwError(extractError(err)); setPwSuccess(''); },
  });

  const handlePwChange = () => {
    if (!currentPw) { setPwError('Informe a senha atual'); return; }
    if (newPw.length < 8) { setPwError('Nova senha deve ter pelo menos 8 caracteres'); return; }
    if (newPw !== confirmPw) { setPwError('As senhas não conferem'); return; }
    pwMutation.mutate();
  };

  return (
    <Box>
      <PageHeader title="Meu Perfil" subtitle="Gerencie suas informações pessoais" />

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" alignItems="center" spacing={2} mb={3}>
                <Avatar sx={{ width: 64, height: 64, fontSize: 24 }}>{user?.name?.[0]}</Avatar>
                <Box>
                  <Typography variant="h6">{user?.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
                </Box>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              {profileError && <Alert severity="error" sx={{ mb: 2 }}>{profileError}</Alert>}
              {profileSuccess && <Alert severity="success" sx={{ mb: 2 }}>{profileSuccess}</Alert>}
              <TextField fullWidth label="Nome completo" value={name} onChange={(e) => setName(e.target.value)} sx={{ mb: 2 }} />
              <TextField fullWidth label="E-mail" value={user?.email ?? ''} disabled helperText="O e-mail não pode ser alterado aqui" sx={{ mb: 2 }} />
              <Button variant="contained" onClick={() => { if (!name.trim()) { setProfileError('Nome é obrigatório'); return; } updateMutation.mutate(); }} disabled={updateMutation.isPending} startIcon={updateMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
                Salvar Perfil
              </Button>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="h6" fontWeight={600} mb={2}>Alterar Senha</Typography>
              {pwError && <Alert severity="error" sx={{ mb: 2 }}>{pwError}</Alert>}
              {pwSuccess && <Alert severity="success" sx={{ mb: 2 }}>{pwSuccess}</Alert>}
              <TextField fullWidth label="Senha atual" type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} sx={{ mb: 2 }} />
              <TextField fullWidth label="Nova senha" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} sx={{ mb: 2 }} helperText="Mínimo 8 caracteres" />
              <TextField fullWidth label="Confirmar nova senha" type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} sx={{ mb: 2 }} />
              <Button variant="outlined" onClick={handlePwChange} disabled={pwMutation.isPending} startIcon={pwMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
                Alterar Senha
              </Button>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
