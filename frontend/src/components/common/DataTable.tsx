import React from 'react';
import {
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, TablePagination, Box, CircularProgress, Typography, SxProps, useMediaQuery, useTheme, Card, CardContent, Stack,
} from '@mui/material';
import InboxIcon from '@mui/icons-material/Inbox';

export interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
  width?: string | number;
  align?: 'left' | 'center' | 'right';
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  total?: number;
  page?: number;
  rowsPerPage?: number;
  onPageChange?: (page: number) => void;
  onRowsPerPageChange?: (rows: number) => void;
  emptyMessage?: string;
  sx?: SxProps;
  getRowKey?: (row: T) => string | number;
}

export default function DataTable<T extends Record<string, any>>({
  columns, rows, loading = false, total = 0, page = 0, rowsPerPage = 20,
  onPageChange, onRowsPerPageChange, emptyMessage = 'Nenhum registro encontrado.',
  sx, getRowKey,
}: Props<T>) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // Aumentar tamanho do Avatar em mobile (cards)
  React.useEffect(() => {
    if (isMobile) {
      const updateAvatarSize = () => {
        const sheets = Array.from(document.styleSheets);
        for (const sheet of sheets) {
          try {
            const rules = Array.from(sheet.cssRules || []);
            for (const rule of rules) {
              if (rule.selectorText && rule.selectorText.includes('MuiAvatar-root')) {
                if (rule.style) {
                  rule.style.width = '100px';
                  rule.style.height = '100px';
                  rule.style.fontSize = '2.5rem';
                }
              }
            }
          } catch (e) {
            // Ignorar erros de cross-origin
          }
        }
      };
      updateAvatarSize();
      // Aplicar novamente após um pequeno delay para garantir
      const timer = setTimeout(updateAvatarSize, 300);
      return () => clearTimeout(timer);
    }
  }, [isMobile]);

  if (isMobile) {
    // Renderizar como cards em mobile
    return (
      <Box sx={sx}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={32} />
          </Box>
        ) : rows.length === 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, color: 'text.disabled', py: 6 }}>
            <InboxIcon sx={{ fontSize: 40 }} />
            <Typography variant="body2">{emptyMessage}</Typography>
          </Box>
        ) : (
          <Stack spacing={1.5}>
            {rows.map((row, idx) => {
              // Detectar coluna de foto (por render que contém Avatar)
              const photoColumn = columns.find(col => col.render && col.key === 'name');
              const otherColumns = columns.filter(col => col.key !== 'actions' && col.key !== 'name');

              return (
                <Card key={getRowKey ? getRowKey(row) : idx} variant="outlined">
                  <CardContent sx={{ pb: '12px !important', '& .MuiAvatar-root': { width: '100px !important', height: '100px !important', fontSize: '2.5rem !important' } }}>
                    {/* Foto e nome alinhados à esquerda */}
                    {photoColumn && (
                      <Box sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'flex-start', gap: 1.5, mb: 2.5, pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                        {photoColumn.render?.(row)}
                      </Box>
                    )}

                    <Stack spacing={1}>
                      {otherColumns.map((col) => (
                        <Box key={col.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, minWidth: 80, flexShrink: 0 }}>
                            {col.label}
                          </Typography>
                          <Typography variant="body2" sx={{ textAlign: 'right', flex: 1 }}>
                            {col.render ? col.render(row) : row[col.key]}
                          </Typography>
                        </Box>
                      ))}
                      {columns.some(c => c.key === 'actions') && (
                        <Box sx={{ mt: 1.5, pt: 1, borderTop: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                          {columns.find(c => c.key === 'actions')?.render?.(row)}
                        </Box>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          </Stack>
        )}
        {onPageChange && (
          <TablePagination
            component="div"
            count={total}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={(_, p) => onPageChange(p)}
            onRowsPerPageChange={(e) => onRowsPerPageChange?.(parseInt(e.target.value, 10))}
            rowsPerPageOptions={[10, 20, 50, 100]}
            labelRowsPerPage="Por página:"
            labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
            sx={{ mt: 2 }}
          />
        )}
      </Box>
    );
  }

  // Renderizar como tabela em desktop
  return (
    <Box sx={sx}>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {columns.map((col) => (
                <TableCell key={col.key} align={col.align ?? 'left'} width={col.width}>
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 6 }}>
                  <CircularProgress size={32} />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 6 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, color: 'text.disabled' }}>
                    <InboxIcon sx={{ fontSize: 40 }} />
                    <Typography variant="body2">{emptyMessage}</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : rows.map((row, idx) => (
              <TableRow key={getRowKey ? getRowKey(row) : idx} hover>
                {columns.map((col) => (
                  <TableCell key={col.key} align={col.align ?? 'left'}>
                    {col.render ? col.render(row) : row[col.key]}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {onPageChange && (
        <TablePagination
          component="div"
          count={total}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={(_, p) => onPageChange(p)}
          onRowsPerPageChange={(e) => onRowsPerPageChange?.(parseInt(e.target.value, 10))}
          rowsPerPageOptions={[10, 20, 50, 100]}
          labelRowsPerPage="Por página:"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`}
        />
      )}
    </Box>
  );
}
