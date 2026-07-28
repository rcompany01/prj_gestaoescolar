import React, { useState, useMemo } from 'react';
import {
  Box, Autocomplete, TextField, Paper, Table, TableHead, TableBody,
  TableRow, TableCell, Typography, Chip, CircularProgress, Stack,
  ToggleButtonGroup, ToggleButton, Button,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import BadgeIcon from '@mui/icons-material/Badge';
import DownloadIcon from '@mui/icons-material/Download';
import * as XLSX from 'xlsx';
import { useQuery } from '@tanstack/react-query';
import { classService } from '../../services/crud.service';
import { reportsService, AttendanceByClassReport } from '../../services/reports.service';
import { Class } from '../../types';
import PageHeader from '../../components/common/PageHeader';
import { formatDate, getStatusLabel, getStatusColor } from '../../utils/format';

type ViewMode = 'students' | 'staff';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function sanitizeForFilename(text: string): string {
  return text.trim().replace(/\s+/g, '').replace(/[^\w-]+/g, '');
}

function countStatus(row: any, status: 'absent' | 'justified', lessonIds: number[]): number {
  return lessonIds.reduce((count, lessonId) => {
    const cell = row.attendanceByLesson[lessonId];
    return cell?.status === status ? count + 1 : count;
  }, 0);
}

function exportToExcel(report: AttendanceByClassReport, viewMode: ViewMode) {
  const rows = viewMode === 'students' ? report.students : report.staff;
  const getName = (row: any) => (viewMode === 'students' ? row.student.name : row.staff.name);
  const lessonIds = report.lessons.map((l) => l.id);

  const header = ['Nome', 'FALTA', 'JUST', ...report.lessons.map((l) => `${formatDate(l.date)} - ${l.name}`)];
  const matrixData = rows.map((row) => {
    const cells = report.lessons.map((lesson) => {
      const cell = row.attendanceByLesson[lesson.id];
      return cell ? getStatusLabel(cell.status) : '-';
    });
    return [getName(row), countStatus(row, 'absent', lessonIds), countStatus(row, 'justified', lessonIds), ...cells];
  });
  const wsMatrix = XLSX.utils.aoa_to_sheet([header, ...matrixData]);

  const obsHeader = ['Nome', 'Aula', 'Observação'];
  const obsRows: string[][] = [];
  rows.forEach((row) => {
    report.lessons.forEach((lesson) => {
      const cell = row.attendanceByLesson[lesson.id];
      if (cell?.justification) {
        obsRows.push([getName(row), `${formatDate(lesson.date)} - ${lesson.name}`, cell.justification]);
      }
    });
  });
  const wsObs = XLSX.utils.aoa_to_sheet([obsHeader, ...obsRows]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Tabela');
  XLSX.utils.book_append_sheet(wb, wsObs, 'Observações');

  const now = new Date();
  const dateTime = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
  const filename = `ListaPresencaESF${sanitizeForFilename(report.class.name)}${dateTime}.xlsx`;

  XLSX.writeFile(wb, filename);
}

export default function AttendanceByClassReportPage() {
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('students');

  const { data: classesData } = useQuery({
    queryKey: ['classes-report-select'],
    queryFn: () => classService.list({ limit: 500 }),
  });

  const { data: report, isLoading, isError } = useQuery({
    queryKey: ['report-attendance-by-class', selectedClass?.uuid],
    queryFn: () => reportsService.getAttendanceByClass(selectedClass!.uuid),
    enabled: !!selectedClass,
  });

  const classes = classesData?.data ?? [];

  const rows = useMemo(() => {
    if (!report) return [];
    return viewMode === 'students' ? report.students : report.staff;
  }, [report, viewMode]);

  const observations = useMemo(() => {
    if (!report) return [];
    const list: { name: string; lesson: string; justification: string }[] = [];
    rows.forEach((row: any) => {
      const name = viewMode === 'students' ? row.student.name : row.staff.name;
      report.lessons.forEach((lesson) => {
        const cell = row.attendanceByLesson[lesson.id];
        if (cell?.justification) {
          list.push({ name, lesson: `${formatDate(lesson.date)} — ${lesson.name}`, justification: cell.justification });
        }
      });
    });
    return list;
  }, [report, rows, viewMode]);

  return (
    <Box>
      <PageHeader title="Lista de Presença" subtitle="Selecione uma turma para ver o histórico de presença" />

      <Stack direction="row" spacing={2} sx={{ mb: 3 }} flexWrap="wrap" useFlexGap alignItems="center">
        <Autocomplete
          options={classes}
          getOptionLabel={(c) => `${c.name}${c.courseName ? ` — ${c.courseName}` : ''}`}
          value={selectedClass}
          onChange={(_, value) => setSelectedClass(value)}
          isOptionEqualToValue={(a, b) => a.uuid === b.uuid}
          sx={{ minWidth: 320 }}
          renderInput={(params) => <TextField {...params} label="Turma" placeholder="Digite para buscar uma turma..." size="small" />}
        />

        <ToggleButtonGroup value={viewMode} exclusive size="small" onChange={(_, v) => v && setViewMode(v)}>
          <ToggleButton value="students">
            <PersonIcon fontSize="small" sx={{ mr: 1 }} />
            Alunos
          </ToggleButton>
          <ToggleButton value="staff">
            <BadgeIcon fontSize="small" sx={{ mr: 1 }} />
            Equipe de Trabalho
          </ToggleButton>
        </ToggleButtonGroup>

        {report && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => exportToExcel(report, viewMode)}
          >
            Baixar Excel
          </Button>
        )}
      </Stack>

      {!selectedClass && (
        <Typography variant="body2" color="text.secondary">
          Selecione uma turma acima para gerar o relatório.
        </Typography>
      )}

      {selectedClass && isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {selectedClass && isError && (
        <Typography variant="body2" color="error">
          Não foi possível carregar o relatório desta turma.
        </Typography>
      )}

      {report && !isLoading && (
        <>
          {report.lessons.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Esta turma ainda não possui aulas cadastradas.
            </Typography>
          ) : rows.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {viewMode === 'students' ? 'Esta turma ainda não possui alunos matriculados.' : 'Não há membros da equipe de trabalho cadastrados.'}
            </Typography>
          ) : (
            <>
              <Paper variant="outlined" sx={{ overflowX: 'auto', mb: 4 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600, minWidth: 200, position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1 }}>
                        {viewMode === 'students' ? 'Aluno' : 'Membro da Equipe'}
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 600, minWidth: 70 }}>Falta</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 600, minWidth: 70 }}>Just</TableCell>
                      {report.lessons.map((lesson) => (
                        <TableCell key={lesson.id} align="center" sx={{ fontWeight: 600, minWidth: 130 }}>
                          <Typography variant="body2" fontWeight={600}>{formatDate(lesson.date)}</Typography>
                          <Typography variant="caption" color="text.secondary">{lesson.name}</Typography>
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row: any) => {
                      const name = viewMode === 'students' ? row.student.name : row.staff.name;
                      const key = viewMode === 'students' ? row.student.uuid : row.staff.uuid;
                      const lessonIds = report.lessons.map((l) => l.id);
                      const faltaCount = countStatus(row, 'absent', lessonIds);
                      const justCount = countStatus(row, 'justified', lessonIds);
                      return (
                        <TableRow key={key} hover>
                          <TableCell sx={{ position: 'sticky', left: 0, bgcolor: 'background.paper' }}>
                            {name}
                          </TableCell>
                          <TableCell align="center">{faltaCount}</TableCell>
                          <TableCell align="center">{justCount}</TableCell>
                          {report.lessons.map((lesson) => {
                            const cell = row.attendanceByLesson[lesson.id];
                            return (
                              <TableCell key={lesson.id} align="center">
                                {cell ? (
                                  <Chip label={getStatusLabel(cell.status)} size="small" color={getStatusColor(cell.status)} variant="outlined" />
                                ) : (
                                  <Typography variant="body2" color="text.disabled">—</Typography>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Paper>

              <Typography variant="h6" fontWeight={600} sx={{ mb: 1.5 }}>Observações</Typography>
              {observations.length === 0 ? (
                <Typography variant="body2" color="text.secondary">Nenhuma observação registrada.</Typography>
              ) : (
                <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Nome</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Aula</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Observação</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {observations.map((obs, idx) => (
                        <TableRow key={idx} hover>
                          <TableCell>{obs.name}</TableCell>
                          <TableCell>{obs.lesson}</TableCell>
                          <TableCell>{obs.justification}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Paper>
              )}
            </>
          )}
        </>
      )}
    </Box>
  );
}
