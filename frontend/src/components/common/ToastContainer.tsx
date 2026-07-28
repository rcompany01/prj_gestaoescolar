import React from 'react';
import { Snackbar, Alert, Stack } from '@mui/material';

export interface Toast {
  id: number;
  message: string;
  severity: 'success' | 'error' | 'warning' | 'info';
}

interface Props {
  toasts?: Toast[];
  onClose?: (id: number) => void;
}

export default function ToastContainer({ toasts = [], onClose }: Props) {
  return (
    <Stack
      spacing={1}
      sx={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 2000 }}
    >
      {toasts.map((toast) => (
        <Snackbar
          key={toast.id}
          open
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          sx={{ position: 'relative', transform: 'none', left: 'auto', bottom: 'auto' }}
        >
          <Alert
            severity={toast.severity}
            onClose={() => onClose?.(toast.id)}
            variant="filled"
            elevation={6}
          >
            {toast.message}
          </Alert>
        </Snackbar>
      ))}
    </Stack>
  );
}
