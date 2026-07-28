import React, { useState } from 'react';
import {
  TextField, Button, Typography, Box, Alert,
  CircularProgress, InputAdornment, IconButton,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setError('Preencha e-mail e senha.'); return; }
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password, tenantSlug.trim() || undefined);
      navigate('/dashboard');
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box component="form" onSubmit={handleSubmit} noValidate>
      <Typography variant="h6" fontWeight={600} mb={3} textAlign="center">
        Entrar na plataforma
      </Typography>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <TextField
        fullWidth label="E-mail" type="email" value={email}
        onChange={(e) => setEmail(e.target.value)}
        sx={{ mb: 2 }} autoComplete="email" autoFocus required
      />

      <TextField
        fullWidth label="Senha" type={showPassword ? 'text' : 'password'}
        value={password} onChange={(e) => setPassword(e.target.value)}
        sx={{ mb: 2 }} autoComplete="current-password" required
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <IconButton onClick={() => setShowPassword((v) => !v)} edge="end" size="small">
                {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
              </IconButton>
            </InputAdornment>
          ),
        }}
      />

      <TextField
        fullWidth label="Código da escola (opcional)" value={tenantSlug}
        onChange={(e) => setTenantSlug(e.target.value)}
        sx={{ mb: 3 }} placeholder="ex: escola-demo"
        helperText="Deixe em branco para acesso de administrador do sistema"
      />

      <Button
        type="submit" fullWidth variant="contained" size="large"
        disabled={loading}
        startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}
      >
        {loading ? 'Entrando...' : 'Entrar'}
      </Button>
    </Box>
  );
}
