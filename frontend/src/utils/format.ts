// Converte ISO (YYYY-MM-DD) para exibição BR (DD/MM/YYYY)
export function isoToBrDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [yyyy, mm, dd] = isoDate.slice(0, 10).split('-');
  if (!yyyy || !mm || !dd) return '';
  return `${dd}/${mm}/${yyyy}`;
}

// Converte entrada BR (DD/MM/YYYY) para ISO (YYYY-MM-DD)
export function brToIsoDate(brDate: string | null | undefined): string {
  if (!brDate) return '';
  const match = brDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return '';
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  // Data pura ("YYYY-MM-DD", sem horário): parse manual evita shift de fuso —
  // `new Date("2026-08-20")` é interpretado como UTC meia-noite e, ao exibir
  // em fuso local negativo (ex: Brasil, UTC-3), regride para o dia anterior.
  if (!isoDate.includes('T')) {
    const br = isoToBrDate(isoDate);
    if (br) return br;
  }
  try {
    return new Date(isoDate).toLocaleDateString('pt-BR');
  } catch {
    return isoDate;
  }
}

export function formatDateTime(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  try {
    return new Date(isoDate).toLocaleString('pt-BR');
  } catch {
    return isoDate;
  }
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '-';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone;
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null) return '-';
  return `${Math.round(value)}%`;
}

export function calcAttendancePercent(present: number, total: number): number {
  if (total === 0) return 100;
  return Math.round((present / total) * 100);
}

// Extrai apenas dia/mês de uma data ISO, para exibir o "dia do aniversário" sem o ano
export function formatDayMonth(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const [, mm, dd] = isoDate.slice(0, 10).split('-');
  if (!mm || !dd) return '';
  return `${dd}/${mm}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Verifica se o aniversário (mês/dia de birthDateIso) cai na janela de -15 a +7
// dias em relação a hoje. Testa a ocorrência em ano-1/ano/ano+1 para lidar
// corretamente com o "wraparound" de virada de ano (ex: aniversário em
// dezembro quando hoje é janeiro).
export function getBirthdayReminder(birthDateIso: string | null | undefined): { diffDays: number } | null {
  if (!birthDateIso) return null;
  const parts = birthDateIso.slice(0, 10).split('-').map(Number);
  const mm = parts[1];
  const dd = parts[2];
  if (!mm || !dd) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffs = [-1, 0, 1].map((yearOffset) => {
    const candidate = new Date(today.getFullYear() + yearOffset, mm - 1, dd);
    candidate.setHours(0, 0, 0, 0);
    return Math.round((candidate.getTime() - today.getTime()) / 86400000);
  });
  const closest = diffs.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a));

  return closest >= -15 && closest <= 7 ? { diffDays: closest } : null;
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    active: 'Ativo',
    inactive: 'Inativo',
    suspended: 'Suspenso',
    closed: 'Encerrada',
    dropout: 'Desistente',
    scheduled: 'Agendada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
    present: 'Presente',
    absent: 'Falta',
    justified: 'Justificado',
    basic: 'Básico',
    standard: 'Standard',
    premium: 'Premium',
    presencial: 'Presencial',
    online: 'Online',
  };
  return labels[status] ?? status;
}

export function getStatusColor(status: string): 'success' | 'error' | 'warning' | 'default' | 'info' {
  const map: Record<string, 'success' | 'error' | 'warning' | 'default' | 'info'> = {
    active: 'success',
    inactive: 'default',
    suspended: 'error',
    closed: 'default',
    dropout: 'error',
    scheduled: 'info',
    completed: 'success',
    cancelled: 'error',
    present: 'success',
    absent: 'error',
    justified: 'warning',
  };
  return map[status] ?? 'default';
}
