"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.get('/overview', async (_req, res) => {
    try {
        const [residents, facilities, bookings, memberships, discussions, umkm] = await prisma.$transaction([
            prisma.user.count(), prisma.facility.count({ where: { available: true } }), prisma.booking.count(),
            prisma.communityMembership.count(), prisma.forumPost.count(), prisma.kulinerUmkm.count(),
        ]);
        res.json({ residents, facilities, bookings, memberships, discussions, umkm });
    }
    catch (error) {
        console.error('Gagal mengambil ringkasan publik:', error);
        res.status(500).json({ message: 'Ringkasan gagal dimuat.' });
    }
});
exports.default = router;
//# sourceMappingURL=public.js.map