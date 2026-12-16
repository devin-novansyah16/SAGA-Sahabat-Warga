const backendPort = import.meta.env.VITE_BACKEND_PORT || '3001';
const API_BASE_URL = import.meta.env.VITE_API_URL || `http://localhost:${backendPort}`;

export interface Overview {
  residents: number;
  regionalAdmins: number;
  superAdmins: number;
  bookings: number;
  memberships: number;
  umkm: number;
  total: number;
}

export type AccountType = 'warga' | 'admin' | 'superadmin' | 'bookings' | 'memberships' | 'umkm' | 'posts' | 'comments';

export interface Facility {
  id: number;
  name: string;
  category: string;
  description: string;
  capacity: string;
  rate: string;
  location: string;
  image: string;
  features: string[];
  available: boolean;
}

export interface Account {
  id: number;
  name: string;
  email: string;
  phone: string;
  detail: string;
  type: string;
  status: string;
  createdAt: string;
}

export interface AccountPage {
  items: Account[];
  total: number;
  page: number;
  pageSize: number;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({})) as { message?: string };
  if (!response.ok) {
    throw new ApiError(data.message || 'Permintaan ke server gagal.', response.status);
  }
  return data as T;
}

export async function loginSuperAdmin(email: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/auth/login/superadmin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return readResponse<{ token?: string; message?: string }>(response);
}

export function requestSuperAdminPasswordReset(email: string) {
  return adminMutation<{ message: string }>('/auth/password-reset/request', '', 'POST', { email, accountType: 'SUPER_ADMIN' });
}

export function completeSuperAdminPasswordReset(token: string, password: string) {
  return adminMutation<{ message: string }>('/auth/password-reset/complete', '', 'POST', { token, password });
}

async function adminFetch<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return readResponse<T>(response);
}

export function getOverview(token: string) {
  return adminFetch<Overview>('/admin/overview', token);
}

export function getAccounts(
  token: string,
  type: AccountType,
  search: string,
  page: number,
  pageSize = 10,
) {
  const params = new URLSearchParams({ search, page: String(page), pageSize: String(pageSize) });
  const endpoint = type === 'bookings'
    ? '/admin/bookings'
    : type === 'memberships'
      ? '/admin/memberships'
      : type === 'umkm'
        ? '/admin/umkm'
        : type === 'posts' || type === 'comments'
          ? `/admin/moderation/${type}?${params.toString()}`
          : `/admin/accounts?type=${type}&${params.toString()}`;
  return adminFetch<AccountPage>(
    type === 'bookings' || type === 'memberships' || type === 'umkm' ? `${endpoint}?${params.toString()}` : endpoint,
    token,
  );
}

export function deleteAccount(token: string, type: 'warga' | 'admin' | 'superadmin' | 'posts' | 'comments', id: number) {
  const path = type === 'posts' || type === 'comments' ? `/admin/moderation/${type}/${id}` : `/admin/accounts/${type}/${id}`;
  return adminMutation<{ message: string }>(path, token, 'DELETE');
}

export async function updateBookingStatus(token: string, id: number, status: 'DIKONFIRMASI' | 'DITOLAK') {
  const response = await fetch(`${API_BASE_URL}/admin/bookings/${id}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });
  return readResponse<{ message: string }>(response);
}

async function adminMutation<T>(path: string, token: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return readResponse<T>(response);
}

export function getFacilitiesAdmin(token: string) {
  return adminFetch<{ items: Facility[] }>('/facilities', token);
}

export function createFacility(token: string, data: Omit<Facility, 'id'>) {
  return adminMutation<{ message: string; item: Facility }>('/facilities', token, 'POST', data);
}

export function updateFacility(token: string, id: number, data: Partial<Omit<Facility, 'id'>>) {
  return adminMutation<{ message: string; item: Facility }>(`/facilities/${id}`, token, 'PATCH', data);
}

export function deleteFacility(token: string, id: number) {
  return adminMutation<{ message: string }>(`/facilities/${id}`, token, 'DELETE');
}

export async function uploadAdminImage(token: string, image: File) {
  const body = new FormData(); body.append('image', image);
  const response = await fetch(`${API_BASE_URL}/uploads/image`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  return readResponse<{ message: string; url: string }>(response);
}

export function createRegionalAdmin(token: string, data: { namaLengkap: string; nik: string; umur: number; nomorHP: string; alamat: string; email: string; password: string; jabatan: 'RT' | 'RW'; wilayahRT: string }) {
  return adminMutation<{ message: string }>('/auth/register/admin', token, 'POST', data);
}
