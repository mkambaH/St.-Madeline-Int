export function formatTZS(amount: number | null | undefined, withPrefix = false): string {
  const val = Math.round(amount || 0);
  const formatted = val.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return withPrefix ? `TZS ${formatted}` : formatted;
}

export function formatMonthYear(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getBandColorClass(bandCode: string | null | undefined): string {
  if (bandCode === 'EE' || bandCode === 'ME') return 'text-[#15803D]';
  if (bandCode === 'AE') return 'text-[#B45309]';
  if (bandCode === 'BE') return 'text-[#B91C1C]';
  return 'text-[#635758]';
}

export function getBandLabel(bandCode: string): string {
  switch (bandCode) {
    case 'EE':
      return 'Exceeding';
    case 'ME':
      return 'Meeting';
    case 'AE':
      return 'Approaching';
    case 'BE':
      return 'Beginning';
    default:
      return bandCode;
  }
}

export function getStatusColorClass(status: string): string {
  switch (status) {
    case 'present':
    case 'done':
    case 'paid':
    case 'sent':
    case 'improving':
      return 'text-[#15803D]';
    case 'late':
    case 'partial':
    case 'queued':
    case 'pending':
    case 'steady':
      return 'text-[#B45309]';
    case 'absent':
    case 'sick':
    case 'not done':
    case 'unpaid':
    case 'failed':
    case 'needs attention':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#635758]';
  }
}
