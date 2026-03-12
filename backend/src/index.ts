import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import chatRoutes from './routes/chat';
import uploadRoutes from './routes/upload';
import productRoutes from './routes/products';
import quotationRoutes from './routes/quotation';
import openclawRoutes from './routes/openclaw';
import toolsRoutes from './routes/tools';
import authRoutes from './routes/auth';
import { initializeDatabase } from './models/database';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 中间件
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/products', productRoutes);
app.use('/api/quotation', quotationRoutes);
app.use('/api/openclaw', openclawRoutes);
app.use('/api/tools', toolsRoutes);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 初始化数据库并启动服务
async function startServer() {
  try {
    await initializeDatabase();
    console.log('数据库初始化成功');
    
    app.listen(PORT, () => {
      console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('服务器启动失败:', error);
    process.exit(1);
  }
}

startServer();
