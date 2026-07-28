import React from 'react';
import { Box, Typography, Button, SxProps } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

interface Action {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  variant?: 'contained' | 'outlined' | 'text';
  color?: 'primary' | 'secondary' | 'error' | 'warning' | 'success';
  disabled?: boolean;
}

interface Props {
  title: string;
  subtitle?: string;
  action?: Action;
  actions?: Action[];
  sx?: SxProps;
}

export default function PageHeader({ title, subtitle, action, actions, sx }: Props) {
  const allActions = action ? [action] : (actions ?? []);

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3, ...sx }}>
      <Box>
        <Typography variant="h5" fontWeight={700} color="text.primary">
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {allActions.length > 0 && (
        <Box sx={{ display: 'flex', gap: 1 }}>
          {allActions.map((a, i) => (
            <Button
              key={i}
              variant={a.variant ?? 'contained'}
              color={a.color ?? 'primary'}
              onClick={a.onClick}
              startIcon={a.icon ?? (a.variant !== 'outlined' ? <AddIcon /> : undefined)}
              disabled={a.disabled}
            >
              {a.label}
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
}
