import React from 'react';
import { Chip } from '@mui/material';
import { getStatusLabel, getStatusColor } from '../../utils/format';

interface Props {
  status: string;
  size?: 'small' | 'medium';
}

export default function StatusChip({ status, size = 'small' }: Props) {
  return (
    <Chip
      label={getStatusLabel(status)}
      color={getStatusColor(status)}
      size={size}
      variant="outlined"
    />
  );
}
