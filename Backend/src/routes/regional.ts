import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { parseRegion } from '../utils/regions';

const router = Router();
const prisma = new PrismaClient();

function requireRegionalAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) { res.status(401).json({ message: 'Silakan login sebagai Admin RT/RW.' }); return; }
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === 'string' || !['ADMIN_RT', 'ADMIN_RW'].includes(String(payload.role)) || typeof payload.id !== 'number') {
      res.status(403).json({ message: 'Fitur ini hanya tersedia untuk Admin RT/RW.' }); return;
    }
    res.locals.adminId = payload.id;
    next();
  } catch { res.status(401).json({ message: 'Sesi login berakhir. Silakan login kembali.' }); }
}

router.use(requireRegionalAdmin);

async function getScope(adminId: number) {
  const admin = await prisma.adminRtRw.findUnique({ where: { id: adminId }, select: { wilayahRt: true, jabatan: true, namaLengkap: true } });
  if (!admin) throw new Error('Akun admin tidak ditemukan.');
  const adminRegion = parseRegion(admin.wilayahRt);
  if (!adminRegion) throw new Error('Wilayah akun admin belum memiliki format yang dikenali.');
  const users = await prisma.user.findMany({ select: { id: true, wilayahRt: true } });
  const sameRwUsers = users.filter((user) => {
    const userRegion = parseRegion(user.wilayahRt);
    return userRegion !== null && userRegion.rw === adminRegion.rw;
  });
  const userIds = sameRwUsers.filter((user) =>
    admin.jabatan === 'RW' || parseRegion(user.wilayahRt)?.rt === adminRegion.rt
  ).map((user) => user.id);
  // Facilities are shared across RTs within the same RW.
  const bookingUserIds = sameRwUsers.map((user) => user.id);
  return { admin, userIds, bookingUserIds };
}

router.get('/overview', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { admin, userIds, bookingUserIds } = await getScope(res.locals.adminId as number);
    const [residents, bookings, memberships, pendingBookings] = await prisma.$transaction([
      prisma.user.count({ where: { id: { in: userIds } } }),
      prisma.booking.count({ where: { userId: { in: bookingUserIds } } }),
      prisma.communityMembership.count({ where: { userId: { in: userIds } } }),
      prisma.booking.count({ where: { status: 'MENUNGGU', userId: { in: bookingUserIds } } }),
    ]);
    res.json({ admin: { name: admin.namaLengkap, role: admin.jabatan, region: admin.wilayahRt }, residents, bookings, memberships, pendingBookings });
  } catch (error) { console.error('Gagal mengambil ringkasan wilayah:', error); res.status(500).json({ message: 'Ringkasan wilayah gagal dimuat.' }); }
});

router.get('/residents', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { userIds } = await getScope(res.locals.adminId as number);
    const items = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, namaLengkap: true, email: true, nomorHp: true, alamat: true, wilayahRt: true, createdAt: true }, orderBy: { namaLengkap: 'asc' } });
    res.json({ items });
  } catch (error) { console.error('Gagal mengambil warga wilayah:', error); res.status(500).json({ message: 'Daftar warga gagal dimuat.' }); }
});

router.get('/bookings', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { bookingUserIds } = await getScope(res.locals.adminId as number);
    const items = await prisma.booking.findMany({
      where: { userId: { in: bookingUserIds } },
      include: { user: { select: { namaLengkap: true, email: true, nomorHp: true, wilayahRt: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items: items.map((item) => ({ id: item.id, name: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, wilayahRt: item.user.wilayahRt, facilityName: item.facilityName, bookingDate: item.bookingDate, timeSlot: item.timeSlot, status: item.status, createdAt: item.createdAt })) });
  } catch (error) { console.error('Gagal mengambil booking wilayah:', error); res.status(500).json({ message: 'Daftar booking wilayah gagal dimuat.' }); }
});

router.patch('/bookings/:id/status', async (req: Request, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!Number.isInteger(id) || id < 1 || !['DIKONFIRMASI', 'DITOLAK'].includes(status)) { res.status(400).json({ message: 'ID atau status booking tidak valid.' }); return; }
  try {
    const { admin, bookingUserIds } = await getScope(res.locals.adminId as number);
    const booking = await prisma.$transaction(async (tx) => {
      const result = await tx.booking.updateMany({
        where: { id, status: 'MENUNGGU', userId: { in: bookingUserIds } },
        data: { status, ...(status === 'DITOLAK' ? { activeSlotKey: null } : {}) },
      });
      if (!result.count) return null;
      const changedBooking = await tx.booking.findUniqueOrThrow({ where: { id }, select: { userId: true, facilityName: true, bookingDate: true, timeSlot: true, status: true } });
      const region = parseRegion(admin.wilayahRt);
      const adminLabel = admin.jabatan === 'RT' && region?.rt != null
        ? `Admin RT ${String(region.rt).padStart(2, '0')} / RW ${String(region.rw).padStart(2, '0')}`
        : `Admin RW ${String(region?.rw).padStart(2, '0')}`;
      await tx.notification.create({ data: {
        userId: changedBooking.userId,
        title: changedBooking.status === 'DIKONFIRMASI' ? 'Booking dikonfirmasi' : 'Booking ditolak',
        message: `Booking ${changedBooking.facilityName} tanggal ${changedBooking.bookingDate.toISOString().slice(0, 10)} (${changedBooking.timeSlot}) ${changedBooking.status === 'DIKONFIRMASI' ? 'telah dikonfirmasi' : 'ditolak'} oleh ${adminLabel}.`,
        type: 'BOOKING_STATUS',
      } });
      return changedBooking;
    });
    if (!booking) { res.status(404).json({ message: 'Booking menunggu tidak ditemukan dalam RW akun ini.' }); return; }
    res.json({ message: status === 'DIKONFIRMASI' ? 'Booking dikonfirmasi.' : 'Booking ditolak.' });
  } catch (error) { console.error('Gagal mengubah status booking wilayah:', error); res.status(500).json({ message: 'Status booking gagal diubah.' }); }
});

router.get('/memberships', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { userIds } = await getScope(res.locals.adminId as number);
    const items = await prisma.communityMembership.findMany({
      where: { userId: { in: userIds } },
      include: { user: { select: { namaLengkap: true, email: true, nomorHp: true } } },
      orderBy: { joinedAt: 'desc' },
    });
    res.json({ items: items.map((item) => ({ id: item.id, name: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, communityName: item.communityName, status: item.status, joinedAt: item.joinedAt })) });
  } catch (error) { console.error('Gagal mengambil anggota wilayah:', error); res.status(500).json({ message: 'Daftar anggota wilayah gagal dimuat.' }); }
});

router.get('/umkm', async (_req: Request, res: Response): Promise<void> => {
  try {
    const { userIds } = await getScope(res.locals.adminId as number);
    const items = await prisma.umkmProfile.findMany({
      where: { userId: { in: userIds }, category: 'Kuliner' },
      include: { user: { select: {
        namaLengkap: true, email: true, nomorHp: true, wilayahRt: true,
        registeredKulinerUmkm: { include: { menus: { orderBy: [{ category: 'asc' }, { name: 'asc' }] } } },
      } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ items: items.map((item) => ({
      id: item.id, userId: item.userId, name: item.name, category: 'Kuliner', description: item.description,
      owner: item.user.namaLengkap, email: item.user.email, phone: item.user.nomorHp, location: item.location,
      orderContact: item.user.registeredKulinerUmkm?.orderContact ?? '', openingHours: item.user.registeredKulinerUmkm?.openingHours ?? '',
      wilayahRt: item.user.wilayahRt, products: item.products.split(',').map((value) => value.trim()).filter(Boolean),
      image: item.image, joinedDate: item.createdAt,
      menus: item.user.registeredKulinerUmkm?.menus.length
        ? item.user.registeredKulinerUmkm.menus.map((menu) => ({ id: menu.id, name: menu.name, category: menu.category, description: menu.description, price: menu.price }))
        : item.products.split(',').map((value) => value.trim()).filter(Boolean).map((menuName) => ({ id: null, name: menuName, category: '', description: '', price: null })),
    })) });
  } catch (error) { console.error('Gagal mengambil UMKM kuliner wilayah:', error); res.status(500).json({ message: 'Daftar UMKM wilayah gagal dimuat.' }); }
});

router.put('/umkm/:userId', async (req: Request, res: Response): Promise<void> => {
  const userId = Number(req.params.userId);
  const { name, description, location, orderContact, openingHours, menus, image = '' } = req.body ?? {};
  const validCategories = ['Makanan', 'Minuman', 'Camilan'];
  const validMenus = Array.isArray(menus) && menus.length > 0 && menus.length <= 50 && menus.every((menu: unknown) => {
    if (!menu || typeof menu !== 'object') return false;
    const item = menu as { id?: unknown; name?: unknown; category?: unknown; description?: unknown; price?: unknown };
    return (item.id === undefined || (Number.isInteger(item.id) && Number(item.id) > 0))
      && typeof item.name === 'string' && item.name.trim().length >= 2 && item.name.trim().length <= 180
      && typeof item.category === 'string' && validCategories.includes(item.category)
      && typeof item.description === 'string' && item.description.length <= 3000
      && Number.isInteger(item.price) && Number(item.price) > 0;
  });
  if (!Number.isInteger(userId) || userId < 1 || typeof name !== 'string' || name.trim().length < 2 || name.length > 120 || typeof description !== 'string' || description.trim().length < 10 || typeof location !== 'string' || location.trim().length < 3 || typeof orderContact !== 'string' || orderContact.trim().length < 6 || orderContact.trim().length > 60 || typeof openingHours !== 'string' || openingHours.trim().length < 3 || openingHours.trim().length > 160 || !validMenus || typeof image !== 'string' || image.length > 2000) {
    res.status(400).json({ message: 'Lengkapi pemilik, nama usaha, lokasi, kontak pemesanan, jam operasional, deskripsi, serta minimal satu menu dengan kategori dan harga yang valid.' }); return;
  }
  try {
    const { userIds } = await getScope(res.locals.adminId as number);
    if (!userIds.includes(userId)) { res.status(403).json({ message: 'Warga yang dipilih berada di luar wilayah akun admin ini.' }); return; }
    const existingName = await prisma.kulinerUmkm.findUnique({ where: { name: name.trim() }, select: { registeredByUserId: true } });
    if (existingName && existingName.registeredByUserId !== userId) {
      res.status(409).json({ message: 'Nama toko tersebut sudah ada di katalog. Gunakan nama toko yang berbeda agar data menu tidak tertukar.' }); return;
    }
    const registeredShop = await prisma.kulinerUmkm.findUnique({ where: { registeredByUserId: userId }, select: { id: true } });
    const registeredMenuIds = registeredShop
      ? new Set((await prisma.kulinerMenu.findMany({ where: { umkmId: registeredShop.id }, select: { id: true } })).map((menu) => menu.id))
      : new Set<number>();
    const submittedIds = (menus as { id?: number }[]).flatMap((menu) => menu.id === undefined ? [] : [menu.id]);
    if (submittedIds.some((id) => !registeredMenuIds.has(id))) {
      res.status(400).json({ message: 'Salah satu menu bukan bagian dari UMKM warga yang sedang dikelola.' }); return;
    }
    const productList = (menus as { name: string }[]).map((menu) => menu.name.trim()).join(',');
    await prisma.$transaction(async (tx) => {
      await tx.umkmProfile.upsert({
        where: { userId },
        create: { userId, name: name.trim(), category: 'Kuliner', description: description.trim(), location: location.trim(), products: productList, image: image.trim() },
        update: { name: name.trim(), category: 'Kuliner', description: description.trim(), location: location.trim(), products: productList, image: image.trim() },
      });
      const shop = await tx.kulinerUmkm.upsert({
        where: { registeredByUserId: userId },
        create: { registeredByUserId: userId, name: name.trim(), source: 'RT_RW', verified: false, location: location.trim(), orderContact: orderContact.trim(), openingHours: openingHours.trim(), description: description.trim(), image: image.trim() },
        update: { name: name.trim(), source: 'RT_RW', verified: false, location: location.trim(), orderContact: orderContact.trim(), openingHours: openingHours.trim(), description: description.trim(), image: image.trim() },
      });
      const retainedIds = (menus as { id?: number }[]).flatMap((menu) => menu.id === undefined ? [] : [menu.id]);
      await tx.kulinerMenu.deleteMany({ where: { umkmId: shop.id, ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}) } });
      for (const menu of menus as { id?: number; name: string; category: string; description: string; price: number }[]) {
        const data = { name: menu.name.trim(), category: menu.category, description: menu.description.trim(), price: menu.price };
        if (menu.id !== undefined) await tx.kulinerMenu.update({ where: { id: menu.id }, data });
        else await tx.kulinerMenu.create({ data: { ...data, umkmId: shop.id } });
      }
    });
    res.json({ message: 'Profil UMKM dan menu berhasil disimpan ke katalog chatbot.' });
  } catch (error) {
    console.error('Gagal menyimpan UMKM kuliner wilayah:', error);
    const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : '';
    if (code === 'P2021' || code === 'P2022') {
      res.status(503).json({ message: 'Struktur database belum diperbarui untuk katalog UMKM. Jalankan npx prisma db push dari folder Backend, lalu mulai ulang backend.' }); return;
    }
    if (code === 'P2002') { res.status(409).json({ message: 'Nama usaha atau data menu berbenturan dengan data yang sudah ada. Periksa nama toko dan menu.' }); return; }
    if (code === 'P2025') { res.status(409).json({ message: 'Data menu berubah atau sudah tidak ada. Muat ulang daftar UMKM, lalu coba simpan kembali.' }); return; }
    res.status(500).json({ message: 'Profil UMKM gagal disimpan. Periksa terminal backend untuk detail penyebabnya.' });
  }
});

router.delete('/umkm/:userId', async (req: Request, res: Response): Promise<void> => {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId) || userId < 1) { res.status(400).json({ message: 'ID pemilik UMKM tidak valid.' }); return; }
  try {
    const { userIds } = await getScope(res.locals.adminId as number);
    if (!userIds.includes(userId)) { res.status(403).json({ message: 'UMKM tersebut berada di luar wilayah akun admin ini.' }); return; }

    const [shop, profile] = await Promise.all([
      prisma.kulinerUmkm.findUnique({ where: { registeredByUserId: userId }, select: { id: true } }),
      prisma.umkmProfile.findFirst({ where: { userId, category: 'Kuliner' }, select: { id: true } }),
    ]);
    if (!shop && !profile) { res.status(404).json({ message: 'Data katalog UMKM tidak ditemukan.' }); return; }

    await prisma.$transaction(async (tx) => {
      if (shop) await tx.kulinerUmkm.delete({ where: { id: shop.id } });
      if (profile) await tx.umkmProfile.delete({ where: { id: profile.id } });
    });
    res.json({ message: 'Toko katalog UMKM dan seluruh menunya berhasil dihapus.' });
  } catch (error) { console.error('Gagal menghapus UMKM kuliner wilayah:', error); res.status(500).json({ message: 'Toko katalog UMKM gagal dihapus.' }); }
});

export default router;
