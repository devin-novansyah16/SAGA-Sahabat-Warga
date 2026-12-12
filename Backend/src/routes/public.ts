import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

router.get('/overview', async (_req: Request, res: Response): Promise<void> => {
  try {
    const [residents, facilities, bookings, memberships, discussions, umkm] = await prisma.$transaction([
      prisma.user.count(), prisma.facility.count({ where: { available: true } }), prisma.booking.count(),
      prisma.communityMembership.count(), prisma.forumPost.count(), prisma.kulinerUmkm.count(),
    ]);
    res.json({ residents, facilities, bookings, memberships, discussions, umkm });
  } catch (error) { console.error('Gagal mengambil ringkasan publik:', error); res.status(500).json({ message: 'Ringkasan gagal dimuat.' }); }
});

export default router;
