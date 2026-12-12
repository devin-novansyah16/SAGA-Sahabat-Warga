import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import wargaRoutes from './routes/warga';
import regionalRoutes from './routes/regional';
import facilityRoutes from './routes/facilities';
import communityRoutes from './routes/community';
import publicRoutes from './routes/public';
import uploadRoutes from './routes/uploads';
import culinaryChatbotRoutes from './routes/culinaryChatbot';
import path from 'path';

const app = express();
const PORT = Number(process.env.PORT || 3001);

// Middleware
const origins = [process.env.FRONTEND_URL, process.env.SUPERADMIN_URL].filter(Boolean) as string[];
app.use(cors({
  origin: origins
}));
app.use(express.json());
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

// Routes
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/warga', wargaRoutes);
app.use('/regional', regionalRoutes);
app.use('/facilities', facilityRoutes);
app.use('/community', communityRoutes);
app.use('/public', publicRoutes);
app.use('/uploads', uploadRoutes);
app.use('/recommendations', culinaryChatbotRoutes);

// Default route
app.get('/', (req, res) => {
  res.send('Saga Backend API');
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
