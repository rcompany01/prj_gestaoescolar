import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { Outlet } from 'react-router-dom';
import SchoolIcon from '@mui/icons-material/School';

export default function AuthLayout() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1565c0 0%, #7c3aed 100%)',
        p: 2,
      }}
    >
      <Paper sx={{ p: { xs: 3, sm: 5 }, width: '100%', maxWidth: 420, borderRadius: 3 }}>
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box sx={{ display: 'inline-flex', p: 1.5, borderRadius: 2, bgcolor: 'primary.main', mb: 2 }}>
            <SchoolIcon sx={{ fontSize: 36, color: 'white' }} />
          </Box>
          <Typography variant="h5" fontWeight={700}>SchoolHub</Typography>
          <Typography variant="body2" color="text.secondary">Gestão Escolar Inteligente</Typography>
        </Box>
        <Outlet />
      </Paper>
    </Box>
  );
}
