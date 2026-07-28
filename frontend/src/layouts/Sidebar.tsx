import React, { useState } from 'react';
import {
  Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Toolbar, Divider, Box, Typography, Collapse, Tooltip,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SchoolIcon from '@mui/icons-material/School';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import AssessmentIcon from '@mui/icons-material/Assessment';
import SettingsIcon from '@mui/icons-material/Settings';
import BuildIcon from '@mui/icons-material/Build';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ClassIcon from '@mui/icons-material/Class';
import PersonIcon from '@mui/icons-material/Person';
import GroupIcon from '@mui/icons-material/Group';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import EventNoteIcon from '@mui/icons-material/EventNote';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import BackupIcon from '@mui/icons-material/Backup';
import HistoryIcon from '@mui/icons-material/History';
import BusinessIcon from '@mui/icons-material/Business';

const DRAWER_WIDTH = 240;

const ICON_MAP: Record<string, React.ReactNode> = {
  Dashboard: <DashboardIcon />,
  AdminPanelSettings: <AdminPanelSettingsIcon />,
  School: <SchoolIcon />,
  CheckCircle: <CheckCircleIcon />,
  Assessment: <AssessmentIcon />,
  Settings: <SettingsIcon />,
  Build: <BuildIcon />,
  users: <PeopleIcon />,
  roles: <VerifiedUserIcon />,
  courses: <MenuBookIcon />,
  classes: <ClassIcon />,
  students: <PersonIcon />,
  staff: <GroupIcon />,
  lessons: <EventNoteIcon />,
  attendance: <CheckCircleIcon />,
  audit: <HistoryIcon />,
  backup: <BackupIcon />,
  tenants: <BusinessIcon />,
};

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  children?: NavItem[];
}

const ADMIN_LINKS: NavItem[] = [
  { label: 'Escolas', path: '/tenants', icon: <BusinessIcon /> },
];

const REPORTS_LINKS: NavItem = {
  label: 'Relatórios',
  path: '/reports',
  icon: <AssessmentIcon />,
  children: [
    { label: 'Lista de Presença - Turma', path: '/reports/attendance-by-class', icon: <EventNoteIcon /> },
  ],
};

export default function Sidebar({ open, onClose }: { open: boolean; onClose?: () => void }) {
  const { user, menu = [], can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const isMobile = typeof onClose === 'function';

  const grouped = React.useMemo(() => {
    if (!menu || !Array.isArray(menu)) return [];
    const map = new Map<string, { moduleName: string; icon: string; items: typeof menu }>();
    for (const item of menu) {
      if (!map.has(item.moduleName)) {
        map.set(item.moduleName, { moduleName: item.moduleName, icon: item.moduleIcon, items: [] });
      }
      map.get(item.moduleName)!.items.push(item);
    }
    return Array.from(map.values());
  }, [menu]);

  const handleNavigate = (path: string) => {
    navigate(path);
    if (isMobile) onClose?.();
  };

  const toggleExpand = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isActive = (path: string) => location.pathname.startsWith(path);

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ px: 2 }}>
        <SchoolIcon color="primary" sx={{ mr: 1 }} />
        <Typography variant="h6" fontWeight={700} color="primary">SchoolHub</Typography>
      </Toolbar>
      <Divider />

      <Box sx={{ overflowY: 'auto', flex: 1, py: 1 }}>
        <ListItemButton
          onClick={() => handleNavigate('/dashboard')}
          selected={isActive('/dashboard')}
          sx={{ mx: 1, borderRadius: 1, mb: 0.5 }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}><DashboardIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary="Dashboard" primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
        </ListItemButton>

        {user?.isSuperAdmin && (
          <>
            <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 0.5, display: 'block', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Sistema
            </Typography>
            {ADMIN_LINKS.map((link) => (
              <ListItemButton
                key={link.path}
                onClick={() => handleNavigate(link.path)}
                selected={isActive(link.path)}
                sx={{ mx: 1, borderRadius: 1, mb: 0.5 }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{link.icon}</ListItemIcon>
                <ListItemText primary={link.label} primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
              </ListItemButton>
            ))}

            <ListItemButton onClick={() => toggleExpand('__reports__')} sx={{ mx: 1, borderRadius: 1 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>{REPORTS_LINKS.icon}</ListItemIcon>
              <ListItemText primary={REPORTS_LINKS.label} primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
              {expanded.__reports__ ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </ListItemButton>
            <Collapse in={expanded.__reports__ === true} timeout={300} unmountOnExit>
              <List disablePadding>
                {REPORTS_LINKS.children!.map((child) => (
                  <ListItemButton
                    key={child.path}
                    onClick={() => handleNavigate(child.path)}
                    selected={isActive(child.path)}
                    sx={{ mx: 1, pl: 4, borderRadius: 1, mb: 0.25 }}
                  >
                    <ListItemIcon sx={{ minWidth: 32 }}>{child.icon}</ListItemIcon>
                    <ListItemText primary={child.label} primaryTypographyProps={{ fontSize: 13 }} />
                  </ListItemButton>
                ))}
              </List>
            </Collapse>

            <Divider sx={{ my: 1 }} />
          </>
        )}

        {grouped.map((group) => (
          <React.Fragment key={group.moduleName}>
            {group.items.length === 1 ? (
              <ListItemButton
                onClick={() => handleNavigate(`/${group.items[0].resourceCode}`)}
                selected={isActive(`/${group.items[0].resourceCode}`)}
                sx={{ mx: 1, borderRadius: 1, mb: 0.5 }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {ICON_MAP[group.items[0].resourceCode] ?? ICON_MAP[group.icon] ?? <SchoolIcon fontSize="small" />}
                </ListItemIcon>
                <ListItemText primary={group.items[0].resourceName} primaryTypographyProps={{ fontSize: 14, fontWeight: 500 }} />
              </ListItemButton>
            ) : (
              <>
                <ListItemButton onClick={() => toggleExpand(group.moduleName)} sx={{ mx: 1, borderRadius: 1 }}>
                  <ListItemIcon sx={{ minWidth: 36 }}>
                    {ICON_MAP[group.icon] ?? <SchoolIcon fontSize="small" />}
                  </ListItemIcon>
                  <ListItemText primary={group.moduleName} primaryTypographyProps={{ fontSize: 13, fontWeight: 600, color: 'text.secondary' }} />
                  {expanded[group.moduleName] ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                </ListItemButton>
                <Collapse in={expanded[group.moduleName] === true} timeout={300} unmountOnExit>
                  <List disablePadding>
                    {group.items.map((item) => (
                      <ListItemButton
                        key={item.resourceCode}
                        onClick={() => handleNavigate(`/${item.resourceCode}`)}
                        selected={isActive(`/${item.resourceCode}`)}
                        sx={{ mx: 1, pl: 4, borderRadius: 1, mb: 0.25 }}
                      >
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          {React.cloneElement(ICON_MAP[item.resourceCode] as React.ReactElement ?? <SchoolIcon />, { fontSize: 'small' })}
                        </ListItemIcon>
                        <ListItemText primary={item.resourceName} primaryTypographyProps={{ fontSize: 13 }} />
                      </ListItemButton>
                    ))}
                  </List>
                </Collapse>
              </>
            )}
          </React.Fragment>
        ))}
      </Box>

      <Divider />
      <Box sx={{ p: 2 }}>
        <Typography variant="caption" color="text.disabled">SchoolHub v1.0</Typography>
      </Box>
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer variant="temporary" open={open} onClose={onClose} ModalProps={{ keepMounted: true }}
        sx={{ '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}>
        {drawer}
      </Drawer>
    );
  }

  return (
    <Drawer variant="permanent" open
      sx={{ width: DRAWER_WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}>
      {drawer}
    </Drawer>
  );
}
