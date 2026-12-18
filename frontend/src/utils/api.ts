const backendPort = import.meta.env.VITE_BACKEND_PORT || '3001';
const API_BASE_URL = import.meta.env.VITE_API_URL || `http://localhost:${backendPort}`;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  const data = await response.json().catch(() => ({})) as { message?: string };
  if (!response.ok) throw new ApiError(data.message || 'Permintaan ke server gagal.', response.status);
  return data as T;
}

const jsonOptions = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const authOptions = (token: string, body?: unknown): RequestInit => ({
  method: body === undefined ? 'GET' : 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
  },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

export interface WargaCredentials {
  email: string;
  password: string;
}

export interface WargaRegistration extends WargaCredentials {
  namaLengkap: string;
  nik: string;
  umur: number;
  nomorHP: string;
  alamat: string;
  wilayahRT: string;
}

export interface WargaProfile {
  id: number;
  namaLengkap: string;
  nik: string;
  umur: number;
  nomorHp: string;
  alamat: string;
  wilayahRt: string;
  email: string;
  createdAt: string;
}

export interface Facility {
  id: number;
  name: string;
  category?: string;
  description: string;
  capacity: string;
  rate: string;
  location: string;
  image: string;
  features: string[];
  available: boolean;
}

export interface CommunityPost {
  id: number;
  title: string;
  content: string;
  category: string;
  author: string;
  createdAt: string;
  likes: number;
  commentsCount: number;
  likedByMe: boolean;
  comments: { id: number; author: string; content: string; createdAt: string }[];
}

export interface UmkmListing {
  id: number;
  name: string;
  category: string;
  description: string;
  owner: string;
  email: string;
  phone: string;
  location: string;
  products: string[];
  image: string;
  joinedDate: string;
  isMine?: boolean;
}

export interface RegionalUmkmListing extends UmkmListing {
  userId: number;
  wilayahRt: string;
  orderContact: string;
  openingHours: string;
  menus: { id: number | null; name: string; category: string; description: string; price: number | null }[];
}

export interface CulinaryRecommendation {
  id: number;
  shopId: number;
  name: string;
  category: string;
  description: string;
  price: number;
  shopName: string;
  verified: boolean;
  source: string;
  similarity: number;
  location?: string;
}

export interface CulinaryMenuCatalogItem {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
}

export interface CulinaryShopCatalog {
  id: number;
  name: string;
  source: string;
  verified: boolean;
  location?: string;
  orderContact?: string;
  openingHours?: string;
  description?: string;
  image?: string;
  menuCount: number;
  menus: CulinaryMenuCatalogItem[];
}

export function askCulinaryChatbot(message: string) {
  return request<{ answer: string; items: CulinaryRecommendation[]; filters: { maxPrice: number; priceMode: 'any' | 'exact' | 'max' | 'min'; category: string; keywords: string[] } }>(
    '/recommendations/culinary', jsonOptions({ message }),
  );
}

export function getCulinaryShops() {
  return request<{ items: CulinaryShopCatalog[] }>('/recommendations/shops');
}

export function getCulinaryShop(id: number) {
  return request<{ item: CulinaryShopCatalog }>(`/recommendations/shops/${id}`);
}

export interface PublicOverview {
  residents: number;
  facilities: number;
  bookings: number;
  memberships: number;
  discussions: number;
  umkm: number;
}

export interface WargaBooking {
  id: number;
  facilityName: string;
  bookingDate: string;
  timeSlot: string;
  status: string;
  createdAt: string;
}

export interface WargaNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export function getWargaNotifications(token: string) {
  return request<{ items: WargaNotification[]; unread: number }>('/warga/notifications', authOptions(token));
}

export function markWargaNotificationsRead(token: string) {
  return request<{ message: string }>('/warga/notifications/read-all', {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}` },
  });
}

export interface CommunityMembership {
  id: number;
  communityName: string;
  status: string;
  joinedAt: string;
}

export async function loginWarga(email: string, password: string) {
  return request<{ message: string; token: string; role: string }>(
    '/auth/login/warga',
    jsonOptions({ email, password }),
  );
}

export type ResetAccountType = 'WARGA' | 'ADMIN_RT_RW' | 'SUPER_ADMIN';

export function requestPasswordReset(email: string, accountType: ResetAccountType) {
  return request<{ message: string }>('/auth/password-reset/request', jsonOptions({ email, accountType }));
}

export function completePasswordReset(token: string, password: string) {
  return request<{ message: string }>('/auth/password-reset/complete', jsonOptions({ token, password }));
}

export async function registerWarga(data: WargaRegistration) {
  return request<{ message: string; user: { id: number; namaLengkap: string; email: string } }>(
    '/auth/register/warga',
    jsonOptions(data),
  );
}

export function getWargaBookings(token: string) {
  return request<{ items: WargaBooking[] }>('/warga/bookings', authOptions(token));
}

export function createWargaBooking(
  token: string,
  data: { facilityName: string; date: string; timeSlot: string },
) {
  return request<{ message: string; booking: WargaBooking }>(
    '/warga/bookings',
    authOptions(token, data),
  );
}

export interface BookingRecommendation {
  facilityName: string;
  date: string;
  timeSlot: string;
  kind: 'FASILITAS_LAIN' | 'JAM_LAIN' | 'HARI_LAIN' | 'KOMBINASI';
  reason: string;
  cost: number;
}

export function getBookingRecommendations(
  token: string,
  params: { facilityName: string; date: string; timeSlot: string },
) {
  const query = new URLSearchParams(params).toString();
  return request<{ requestedAvailable: boolean; items: BookingRecommendation[] }>(
    `/warga/bookings/recommendations?${query}`,
    authOptions(token),
  );
}

export function cancelWargaBooking(token: string, id: number) {
  return request<{ message: string }>(`/warga/bookings/${id}/cancel`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
}

export function getCommunityMembership(token: string) {
  return request<{ membership: CommunityMembership | null }>(
    '/warga/community/membership',
    authOptions(token),
  );
}

export function joinCommunity(token: string) {
  return request<{ message: string; membership: CommunityMembership }>(
    '/warga/community/join',
    authOptions(token, {}),
  );
}

export function getWargaProfile(token: string) {
  return request<WargaProfile>('/auth/profile', authOptions(token));
}

export function updateWargaProfile(token: string, data: Pick<WargaProfile, 'namaLengkap' | 'umur' | 'nomorHp' | 'alamat' | 'wilayahRt'>) {
  return request<{ message: string; user: WargaProfile }>('/auth/profile', {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
}

export function loginRegionalAdmin(email: string, password: string) {
  return request<{ token: string; role: 'ADMIN_RT' | 'ADMIN_RW'; message: string }>('/auth/login/admin', jsonOptions({ email, password }));
}

export function getRegionalOverview(token: string) {
  return request<{ admin: { name: string; role: string; region: string }; residents: number; bookings: number; memberships: number; pendingBookings: number }>('/regional/overview', authOptions(token));
}

export function getRegionalResidents(token: string) {
  return request<{ items: { id: number; namaLengkap: string; email: string; nomorHp: string; alamat: string; wilayahRt: string; createdAt: string }[] }>('/regional/residents', authOptions(token));
}

export function getRegionalBookings(token: string) {
  return request<{ items: { id: number; name: string; email: string; phone: string; wilayahRt: string; facilityName: string; bookingDate: string; timeSlot: string; status: string; createdAt: string }[] }>('/regional/bookings', authOptions(token));
}

export function updateRegionalBooking(token: string, id: number, status: 'DIKONFIRMASI' | 'DITOLAK') {
  return request<{ message: string }>(`/regional/bookings/${id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
}

export function getRegionalMemberships(token: string) {
  return request<{ items: { id: number; name: string; email: string; phone: string; communityName: string; status: string; joinedAt: string }[] }>('/regional/memberships', authOptions(token));
}

export function getRegionalUmkm(token: string) {
  return request<{ items: RegionalUmkmListing[] }>('/regional/umkm', authOptions(token));
}

export function saveRegionalUmkm(token: string, userId: number, data: { name: string; description: string; location: string; orderContact: string; openingHours: string; menus: { id?: number; name: string; category: string; description: string; price: number }[]; image: string }) {
  return request<{ message: string }>(`/regional/umkm/${userId}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
}

export function deleteRegionalUmkm(token: string, userId: number) {
  return request<{ message: string }>(`/regional/umkm/${userId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
}

export function getFacilities() {
  return request<{ items: Facility[] }>('/facilities');
}

export function getPublicOverview() {
  return request<PublicOverview>('/public/overview');
}

export function getCommunityPosts(token?: string | null) {
  return request<{ items: CommunityPost[] }>('/community/posts', token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
}

export function createCommunityPost(token: string, data: { title: string; content: string; category: string }) {
  return request<{ item: CommunityPost }>('/community/posts', authOptions(token, data));
}

export function likeCommunityPost(token: string, id: number) {
  return request<{ liked: boolean; likes: number }>(`/community/posts/${id}/like`, authOptions(token, {}));
}

export function commentOnCommunityPost(token: string, id: number, content: string) {
  return request<{ item: CommunityPost['comments'][number] }>(`/community/posts/${id}/comments`, authOptions(token, { content }));
}

export function getUmkmListings(token?: string | null) {
  return request<{ items: UmkmListing[] }>('/community/umkm', token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
}

export async function uploadImage(token: string, image: File) {
  const body = new FormData(); body.append('image', image);
  const response = await fetch(`${API_BASE_URL}/uploads/image`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  const data = await response.json().catch(() => ({})) as { message?: string; url?: string };
  if (!response.ok || !data.url) throw new ApiError(data.message || 'Gambar gagal diunggah.', response.status);
  return data.url;
}
