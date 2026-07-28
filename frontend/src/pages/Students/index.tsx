import React, { useState, useRef } from 'react';
import {
  Box, TextField, IconButton, Tooltip, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Button, Alert, CircularProgress,
  Avatar, MenuItem, Select, FormControl, InputLabel, List, ListItem, ListItemText,
  Typography, Link,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import PersonIcon from '@mui/icons-material/Person';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentService, classService } from '../../services/crud.service';
import { Student, Class } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { extractError } from '../../services/api';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/common/DataTable';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDate, isoToBrDate, brToIsoDate } from '../../utils/format';
import { api, getAccessToken } from '../../services/api';

const CSV_TEMPLATE = 'nome;whatsapp;data_nascimento\nJoão da Silva;11999998888;15/03/2010\nMaria Souza;11988887777;22/07/2011\n';

function downloadCsvTemplate() {
  const blob = new Blob(['﻿' + CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'modelo_importacao_alunos.csv';
  a.click();
  URL.revokeObjectURL(url);
}

interface ImportResult {
  imported: number;
  errors: { line: number; message: string }[];
}

interface StudentForm {
  name: string;
  whatsapp: string;
  birthDate: string; // ISO format (YYYY-MM-DD) internally, but displayed as DD/MM/YYYY
  birthDateDisplay: string; // DD/MM/YYYY for display
  status: string;
  photo: string;
}


const MAX_PHOTO_SIZE = 500 * 1024; // 500KB

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function StudentsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [enrollTarget, setEnrollTarget] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [formData, setFormData] = useState<StudentForm>({ name: '', whatsapp: '', birthDate: '', status: 'active', photo: '' });
  const [selectedClassId, setSelectedClassId] = useState('');
  const [formError, setFormError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['students', page, rowsPerPage, search],
    queryFn: () => studentService.list({ page: page + 1, limit: rowsPerPage, search }),
  });

  const { data: classes } = useQuery({
    queryKey: ['classes-all'],
    queryFn: () => classService.list({ limit: 200, status: 'active' }),
    enabled: enrollDialogOpen,
  });

  const { data: studentClasses, isLoading: loadingStudentClasses } = useQuery({
    queryKey: ['student-classes', enrollTarget?.uuid],
    queryFn: () => studentService.custom<any[]>('GET', `/${enrollTarget!.uuid}/classes`),
    enabled: enrollDialogOpen && !!enrollTarget,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const isoDate = formData.birthDateDisplay ? brToIsoDate(formData.birthDateDisplay) : '';
      const payload = { name: formData.name, whatsapp: formData.whatsapp, birthDate: isoDate || null, status: formData.status, photo: formData.photo || null };
      if (editing) return studentService.update(editing.uuid, payload);
      return studentService.create(payload);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students'] }); handleClose(); },
    onError: (err) => setFormError(extractError(err)),
  });

  const enrollMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/students/${enrollTarget!.uuid}/enroll`, { classId: Number(selectedClassId) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students'] });
      qc.invalidateQueries({ queryKey: ['student-classes', enrollTarget?.uuid] });
      setSelectedClassId('');
      setFormError('');
    },
    onError: (err) => setFormError(extractError(err)),
  });

  const unenrollMutation = useMutation({
    mutationFn: (classUuid: string) => classService.custom('DELETE', `/${classUuid}/students/${enrollTarget!.uuid}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students'] });
      qc.invalidateQueries({ queryKey: ['student-classes', enrollTarget?.uuid] });
    },
  });

  const availableClasses = (classes?.data ?? []).filter(
    (c: Class) => !(studentClasses ?? []).some((sc: any) => sc.uuid === c.uuid)
  );

  const deleteMutation = useMutation({
    mutationFn: () => studentService.delete(deleteTarget!.uuid),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['students'] }); setDeleteTarget(null); },
  });

  const handleOpen = (student?: Student) => {
    setEditing(student ?? null);
    const birthDate = student?.birthDate ?? '';
    setFormData({
      name: student?.name ?? '',
      whatsapp: student?.whatsapp ?? '',
      birthDate: birthDate,
      birthDateDisplay: isoToBrDate(birthDate),
      status: student?.status ?? 'active',
      photo: student?.photo ?? '',
    });
    setFormError('');
    setPhotoError('');
    setDialogOpen(true);
  };

  const handleClose = () => { setDialogOpen(false); setEditing(null); setPhotoError(''); };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError('');
    if (!file.type.startsWith('image/')) {
      setPhotoError('Selecione um arquivo de imagem');
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoError('Imagem muito grande (máximo 500KB)');
      return;
    }

    const dataUrl = await fileToDataUrl(file);
    setFormData((p) => ({ ...p, photo: dataUrl }));
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setImportError('');
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const token = getAccessToken();

      const res = await fetch('/api/v1/students/import', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        // Erros de validação (tudo-ou-nada) vêm com data.errors mesmo em resposta de erro
        if (json.data?.errors) {
          setImportResult(json.data);
        } else {
          setImportError(json.message ?? 'Falha ao importar arquivo');
        }
        return;
      }

      setImportResult(json.data);
      qc.invalidateQueries({ queryKey: ['students'] });
    } catch (err) {
      setImportError('Não foi possível enviar o arquivo. Tente novamente.');
    } finally {
      setImporting(false);
    }
  };

  const columns: Column<Student>[] = [
    {
      key: 'name', label: 'Nome',
      render: (r) => (
        <Stack direction="row" alignItems="center" spacing={1}>
          <Avatar sx={{ width: 28, height: 28, fontSize: 12 }} src={r.photo ?? undefined}>{r.name[0]}</Avatar>
          <span>{r.name}</span>
        </Stack>
      ),
    },
    {
      key: 'whatsapp', label: 'WhatsApp',
      render: (r) => r.whatsapp ? (
        <Link
          href={`https://wa.me/55${r.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
        >
          {r.whatsapp}
        </Link>
      ) : '-',
    },
    { key: 'birthDate', label: 'Nascimento', render: (r) => formatDate(r.birthDate), width: 120 },
    { key: 'status', label: 'Status', render: (r) => <StatusChip status={r.status} />, width: 100 },
    {
      key: 'actions', label: '', width: 130, align: 'left',
      render: (row) => (
        <Stack direction="row" justifyContent="flex-start" spacing={0.5}>
          {can('students', 'UPDATE') && (
            <Tooltip title="Turmas do aluno"><IconButton size="small" color="primary" onClick={() => { setEnrollTarget(row); setSelectedClassId(''); setFormError(''); setEnrollDialogOpen(true); }}><AddIcon fontSize="small" /></IconButton></Tooltip>
          )}
          {can('students', 'UPDATE') && (
            <Tooltip title="Editar"><IconButton size="small" onClick={() => handleOpen(row)}><EditIcon fontSize="small" /></IconButton></Tooltip>
          )}
          {can('students', 'DELETE') && (
            <Tooltip title="Excluir"><IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      <PageHeader
        title="Alunos"
        subtitle={`${data?.meta.total ?? 0} alunos cadastrados`}
        actions={can('students', 'CREATE') ? [
          { label: 'Importar CSV', onClick: () => { setImportResult(null); setImportError(''); setImportDialogOpen(true); }, variant: 'outlined', icon: <UploadFileIcon /> },
          { label: 'Novo Aluno', onClick: () => handleOpen() },
        ] : undefined}
      />

      <input ref={fileInputRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={handleFileSelected} />

      <Box sx={{ mb: 2 }}>
        <TextField placeholder="Buscar alunos..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} size="small" sx={{ width: 300 }} />
      </Box>

      <DataTable
        columns={columns}
        rows={data?.data ?? []}
        loading={isLoading}
        total={data?.meta.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={(v) => { setRowsPerPage(v); setPage(0); }}
        emptyMessage="Nenhum aluno encontrado"
        getRowKey={(r) => r.uuid}
      />

      <Dialog open={dialogOpen} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? 'Editar Aluno' : 'Novo Aluno'}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}

          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Avatar src={formData.photo || undefined} sx={{ width: 56, height: 56 }}>
              {formData.name ? formData.name[0] : <PersonIcon />}
            </Avatar>
            <Box>
              <input ref={photoInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoSelected} />
              <Button size="small" variant="outlined" onClick={() => photoInputRef.current?.click()}>
                {formData.photo ? 'Trocar foto' : 'Adicionar foto'}
              </Button>
              {formData.photo && (
                <Button size="small" color="error" onClick={() => setFormData((p) => ({ ...p, photo: '' }))}>
                  Remover
                </Button>
              )}
              {photoError && <Typography variant="caption" color="error" display="block">{photoError}</Typography>}
            </Box>
          </Stack>

          <TextField fullWidth label="Nome completo *" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} sx={{ mb: 2 }} autoFocus />
          <TextField fullWidth label="WhatsApp *" value={formData.whatsapp} onChange={(e) => setFormData((p) => ({ ...p, whatsapp: e.target.value }))} sx={{ mb: 2 }} placeholder="(11) 99999-9999" />
          <TextField fullWidth label="Data de nascimento" value={formData.birthDateDisplay} onChange={(e) => { const val = e.target.value; setFormData((p) => ({ ...p, birthDateDisplay: val, birthDate: brToIsoDate(val) })); }} sx={{ mb: 2 }} placeholder="DD/MM/YYYY" />
          <FormControl fullWidth size="small">
            <InputLabel>Status</InputLabel>
            <Select value={formData.status} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))} label="Status">
              <MenuItem value="active">Ativo</MenuItem>
              <MenuItem value="inactive">Inativo</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose}>Cancelar</Button>
          <Button
            variant="contained"
            onClick={() => {
              if (!formData.name.trim()) { setFormError('Nome é obrigatório'); return; }
              if (!formData.whatsapp.trim()) { setFormError('WhatsApp é obrigatório'); return; }
              saveMutation.mutate();
            }}
            disabled={saveMutation.isPending}
            startIcon={saveMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={enrollDialogOpen} onClose={() => setEnrollDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Turmas de: {enrollTarget?.name}</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Turmas em que já está matriculado</Typography>
          {loadingStudentClasses ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}><CircularProgress size={20} /></Box>
          ) : (studentClasses ?? []).length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Nenhuma turma vinculada ainda</Typography>
          ) : (
            <List dense sx={{ mb: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
              {(studentClasses ?? []).map((cls: any) => (
                <ListItem
                  key={cls.uuid}
                  secondaryAction={
                    <Tooltip title="Remover desta turma">
                      <IconButton edge="end" size="small" color="error" onClick={() => unenrollMutation.mutate(cls.uuid)} disabled={unenrollMutation.isPending}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  <ListItemText
                    primary={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <span>{cls.name}</span>
                        {cls.dropoutDate && <StatusChip status="dropout" />}
                      </Stack>
                    }
                    secondary={cls.dropoutDate ? `Desistente em ${formatDate(cls.dropoutDate)}` : (cls.courseName ?? undefined)}
                  />
                </ListItem>
              ))}
            </List>
          )}

          <Typography variant="subtitle2" sx={{ mb: 1 }}>Vincular a uma nova turma</Typography>
          <FormControl fullWidth size="small">
            <InputLabel>Selecionar Turma</InputLabel>
            <Select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)} label="Selecionar Turma">
              {availableClasses.length === 0 && <MenuItem value="" disabled>Nenhuma turma disponível</MenuItem>}
              {availableClasses.map((cls: Class) => (
                <MenuItem key={cls.id} value={cls.id}>{cls.name} — {cls.courseName}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEnrollDialogOpen(false)}>Fechar</Button>
          <Button variant="contained" onClick={() => enrollMutation.mutate()} disabled={!selectedClassId || enrollMutation.isPending} startIcon={enrollMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>Matricular</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        message={`Excluir o aluno "${deleteTarget?.name}"?`}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteMutation.isPending}
        severity="error"
        confirmLabel="Excluir"
      />

      <Dialog open={importDialogOpen} onClose={() => setImportDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Importar alunos via CSV</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          {importError && <Alert severity="error" sx={{ mb: 2 }}>{importError}</Alert>}

          {importResult ? (
            <Box>
              <Alert severity={importResult.errors.length > 0 ? 'error' : 'success'} sx={{ mb: 2 }}>
                {importResult.errors.length > 0
                  ? `Nenhum aluno foi importado. ${importResult.errors.length} linha(s) com erro — corrija o arquivo e envie novamente.`
                  : `${importResult.imported} aluno(s) importado(s) com sucesso.`}
              </Alert>
              {importResult.errors.length > 0 && (
                <List dense sx={{ maxHeight: 220, overflow: 'auto', bgcolor: 'action.hover', borderRadius: 1 }}>
                  {importResult.errors.map((err, i) => (
                    <ListItem key={i}>
                      <ListItemText primary={`Linha ${err.line}`} secondary={err.message} />
                    </ListItem>
                  ))}
                </List>
              )}
              <Button sx={{ mt: 2 }} onClick={() => { setImportResult(null); setImportError(''); }}>
                {importResult.errors.length > 0 ? 'Tentar novamente' : 'Importar outro arquivo'}
              </Button>
            </Box>
          ) : (
            <Box>
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                Envie um arquivo <strong>.csv</strong> com as colunas abaixo na primeira linha (cabeçalho).
                O separador pode ser <strong>ponto e vírgula (;)</strong> ou <strong>vírgula (,)</strong>.
              </Typography>
              <Alert severity="info" sx={{ mb: 1.5 }}>
                A importação é tudo-ou-nada: se qualquer linha tiver erro, nenhum aluno será importado.
              </Alert>

              <Box component="table" sx={{ width: '100%', mb: 1.5, fontSize: 14, borderCollapse: 'collapse' }}>
                <Box component="thead">
                  <Box component="tr" sx={{ '& th': { textAlign: 'left', borderBottom: '1px solid', borderColor: 'divider', pb: 0.5 } }}>
                    <Box component="th">Coluna</Box>
                    <Box component="th">Obrigatório</Box>
                    <Box component="th">Formato</Box>
                  </Box>
                </Box>
                <Box component="tbody">
                  <Box component="tr">
                    <Box component="td" sx={{ py: 0.5 }}><code>nome</code></Box>
                    <Box component="td">Sim</Box>
                    <Box component="td">Texto livre</Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ py: 0.5 }}><code>whatsapp</code></Box>
                    <Box component="td">Sim</Box>
                    <Box component="td">Qualquer formato com DDD (será normalizado)</Box>
                  </Box>
                  <Box component="tr">
                    <Box component="td" sx={{ py: 0.5 }}><code>data_nascimento</code></Box>
                    <Box component="td">Não</Box>
                    <Box component="td">dd/mm/aaaa</Box>
                  </Box>
                </Box>
              </Box>

              <Typography variant="body2" sx={{ mb: 2 }}>
                Exemplo de arquivo:
              </Typography>
              <Box component="pre" sx={{ bgcolor: 'action.hover', p: 1.5, borderRadius: 1, fontSize: 12, mb: 2, overflow: 'auto' }}>
{`nome;whatsapp;data_nascimento
João da Silva;11999998888;15/03/2010
Maria Souza;11988887777;22/07/2011`}
              </Box>

              <Link component="button" variant="body2" onClick={downloadCsvTemplate} sx={{ mb: 2, display: 'inline-block' }}>
                Baixar modelo de arquivo (.csv)
              </Link>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setImportDialogOpen(false)}>Fechar</Button>
          {!importResult && (
            <Button
              variant="contained"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              startIcon={importing ? <CircularProgress size={16} color="inherit" /> : <UploadFileIcon />}
            >
              {importing ? 'Enviando...' : 'Selecionar arquivo'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
