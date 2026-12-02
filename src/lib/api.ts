export type Role =
  | 'owner'
  | 'admin'
  | 'class_teacher'
  | 'teacher'
  | 'employee'
  | 'driver'
  | 'parent';

export type Permission =
  | 'dashboard'
  | 'students.read'
  | 'students.write'
  | 'attendance'
  | 'assessments'
  | 'homework'
  | 'reports'
  | 'fees'
  | 'notifications'
  | 'users'
  | 'transport'
  | 'parent_hub'
  | 'teacher_hub';

export interface UserSession {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
  roleLabel: string;
  permissions: Permission[];
  ownedClassIds: number[];
  teachingScope: Array<{ id: number; class_id: number; subject: string }>;
  ownedRouteIds: number[];
}

export interface ActiveTerm {
  id: number;
  name: string;
  year: number;
  start_date: string;
  end_date: string;
  active: number;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

let memoryToken: string | null = null;

export function setMemoryToken(token: string | null): void {
  memoryToken = token;
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData?.error) msg = errData.error;
    } catch {
      // ignore non-json error
    }
    throw new ApiError(res.status, msg);
  }

  return (await res.json()) as T;
}

export async function fetchPdfBlobUrl(url: string): Promise<string> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(url, {
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let msg = `Could not load PDF (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData?.error) msg = errData.error;
    } catch {
      // ignore non-json error
    }
    throw new ApiError(res.status, msg);
  }

  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadPdf(url: string, filename: string): Promise<void> {
  const blobUrl = await fetchPdfBlobUrl(url);
  try {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  }
}
