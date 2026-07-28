import React, { useMemo } from 'react';
import { Grid, Card, CardContent, Typography, Box, Alert, useTheme, Stack, Avatar } from '@mui/material';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import ClassIcon from '@mui/icons-material/Class';
import PeopleIcon from '@mui/icons-material/People';
import GroupIcon from '@mui/icons-material/Group';
import InfoIcon from '@mui/icons-material/Info';
import CakeIcon from '@mui/icons-material/Cake';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { courseService, classService, studentService, staffService } from '../../services/crud.service';
import { getBirthdayReminder, formatDayMonth } from '../../utils/format';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  bgColor: string;
  iconColor: string;
  path: string;
}

function StatCard({ label, value, icon, bgColor, iconColor, path }: StatCardProps) {
  const navigate = useNavigate();
  return (
    <Card
      sx={{
        height: '100%',
        cursor: 'pointer',
        '&:hover': { boxShadow: 6, transform: 'translateY(-2px)' },
        transition: 'all .3s',
        background: `linear-gradient(135deg, ${bgColor}15 0%, ${bgColor}08 100%)`
      }}
      onClick={() => navigate(path)}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography variant="h4" fontWeight={700} sx={{ color: iconColor }}>
              {value}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
          </Box>
          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              bgcolor: `${bgColor}20`,
              color: iconColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const theme = useTheme();

  const { data: coursesData } = useQuery({
    queryKey: ['dashboard-courses-count'],
    queryFn: () => courseService.list({ limit: 1 }),
  });
  const { data: classesData } = useQuery({
    queryKey: ['dashboard-classes-count'],
    queryFn: () => classService.list({ limit: 1 }),
  });
  const { data: studentsData } = useQuery({
    queryKey: ['dashboard-students-count'],
    queryFn: () => studentService.list({ limit: 1 }),
  });
  const { data: staffData } = useQuery({
    queryKey: ['dashboard-staff-count'],
    queryFn: () => staffService.list({ limit: 1 }),
  });

  const { data: allStudentsData } = useQuery({
    queryKey: ['dashboard-students-birthdays'],
    queryFn: () => studentService.list({ limit: 500 }),
  });

  const birthdayStudents = useMemo(() => {
    return (allStudentsData?.data ?? [])
      .map((student: any) => {
        const reminder = getBirthdayReminder(student.birthDate);
        return reminder ? { student, diffDays: reminder.diffDays } : null;
      })
      .filter((x): x is { student: any; diffDays: number } => !!x)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [allStudentsData]);

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={1}>
        👋 Bem-vindo, {user?.name?.split(' ')[0]}!
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Visão geral do sistema educacional
      </Typography>

      <Alert icon={<InfoIcon />} severity="info" sx={{ mb: 3 }}>
        🧪 <strong>Modo DEMO:</strong> Sistema funcionando com dados em memória. Clique em qualquer card para gerenciar os recursos.
      </Alert>

      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" fontWeight={600} mb={2}>
            📋 Menu Rápido
          </Typography>
          <Grid container spacing={1}>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, cursor: 'pointer' }} onClick={() => window.location.href = '/lessons'}>
                <Typography variant="body2" fontWeight={500}>Gerenciar Aulas</Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, cursor: 'pointer' }} onClick={() => window.location.href = '/attendance'}>
                <Typography variant="body2" fontWeight={500}>Lista de Presenças</Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, cursor: 'pointer' }} onClick={() => window.location.href = '/users'}>
                <Typography variant="body2" fontWeight={500}>Gerenciar Usuários</Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, cursor: 'pointer' }} onClick={() => window.location.href = '/audit'}>
                <Typography variant="body2" fontWeight={500}>Ver Auditoria</Typography>
              </Box>
            </Grid>
            {user?.isSuperAdmin && (
              <Grid item xs={12} sm={6} md={3}>
                <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, cursor: 'pointer' }} onClick={() => window.location.href = '/reports/attendance-by-class'}>
                  <Typography variant="body2" fontWeight={500}>Ver Relatórios</Typography>
                </Box>
              </Grid>
            )}
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={3} mb={4}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Cursos Cadastrados"
            value={coursesData?.meta?.total ?? 0}
            icon={<MenuBookIcon sx={{ fontSize: 32 }} />}
            bgColor={theme.palette.primary.main}
            iconColor={theme.palette.primary.main}
            path="/courses"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Turmas"
            value={classesData?.meta?.total ?? 0}
            icon={<ClassIcon sx={{ fontSize: 32 }} />}
            bgColor={theme.palette.secondary.main}
            iconColor={theme.palette.secondary.main}
            path="/classes"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Alunos Matriculados"
            value={studentsData?.meta?.total ?? 0}
            icon={<PeopleIcon sx={{ fontSize: 32 }} />}
            bgColor="#10b981"
            iconColor="#10b981"
            path="/students"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            label="Equipe de Trabalho"
            value={staffData?.meta?.total ?? 0}
            icon={<GroupIcon sx={{ fontSize: 32 }} />}
            bgColor="#f59e0b"
            iconColor="#f59e0b"
            path="/staff"
          />
        </Grid>
      </Grid>

      {birthdayStudents.length > 0 && (
        <Card sx={{ mb: 4 }}>
          <CardContent>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
              <CakeIcon color="primary" />
              <Typography variant="h6" fontWeight={600}>Aniversariantes</Typography>
            </Stack>
            <Stack spacing={1.5}>
              {birthdayStudents.map(({ student, diffDays }) => (
                <Box key={student.uuid} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                  <Avatar src={student.photo ?? undefined} sx={{ width: 32, height: 32, fontSize: 13, flexShrink: 0 }}>
                    {student.name[0]}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {student.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDayMonth(student.birthDate)} — {diffDays === 0 ? 'hoje!' : diffDays > 0 ? `em ${diffDays} dia(s)` : `há ${Math.abs(diffDays)} dia(s)`}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
