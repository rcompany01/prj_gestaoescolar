import React, { useState } from 'react';
import {
  AppBar, Toolbar, IconButton, Typography, Avatar, Box, Menu, MenuItem,
  Divider, ListItemIcon, Chip, useMediaQuery, useTheme, CircularProgress,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LogoutIcon from '@mui/icons-material/Logout';
import PersonIcon from '@mui/icons-material/Person';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import SchoolIcon from '@mui/icons-material/School';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

interface Props {
  onMenuToggle: () => void;
}

export default function Header({ onMenuToggle }: Props) {
  const { user, logout, exitTenant } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [exiting, setExiting] = useState(false);

  const handleLogout = async () => {
    setAnchorEl(null);
    await logout();
    navigate('/login');
  };

  const handleExitTenant = async () => {
    setExiting(true);
    try {
      await exitTenant();
      navigate('/tenants');
    } finally {
      setExiting(false);
    }
  };

  const initials = user?.name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase() ?? '?';

  return (
    <AppBar position="fixed" elevation={0}
      sx={{ zIndex: (t) => t.zIndex.drawer + 1, bgcolor: 'white', borderBottom: '1px solid', borderColor: 'divider' }}>
      <Toolbar>
        {isMobile && (
          <IconButton edge="start" onClick={onMenuToggle} sx={{ mr: 1 }}>
            <MenuIcon />
          </IconButton>
        )}

        <Typography variant="h6" fontWeight={700} color="primary" sx={{ flexGrow: 1 }}>
          SchoolHub
        </Typography>

        {user?.isSuperAdmin && (
          <Chip label="Super Admin" size="small" color="secondary" sx={{ mr: user?.tenantId ? 1 : 2 }} icon={<AdminPanelSettingsIcon />} />
        )}

        {user?.tenantId && (
          <Chip
            label={user.tenantName ?? user.tenantSlug ?? 'Escola'}
            size="small"
            color="primary"
            variant="outlined"
            icon={<SchoolIcon />}
            onDelete={handleExitTenant}
            deleteIcon={exiting ? <CircularProgress size={14} /> : <ExitToAppIcon />}
            sx={{ mr: 2 }}
          />
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
            {user?.name}
          </Typography>
          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} size="small">
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 13, fontWeight: 700 }}>
              {initials}
            </Avatar>
          </IconButton>
        </Box>

        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}>
          <Box sx={{ px: 2, py: 1 }}>
            <Typography fontWeight={600}>{user?.name}</Typography>
            <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
          </Box>
          <Divider />
          <MenuItem onClick={() => { setAnchorEl(null); navigate('/profile'); }}>
            <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
            Meu Perfil
          </MenuItem>
          <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
            <ListItemIcon><LogoutIcon fontSize="small" color="error" /></ListItemIcon>
            Sair
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
