import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import chatRoutes from './routes/chat';
import uploadRoutes from './routes/upload';
import productRoutes from './routes/products';
import quotationRoutes from './routes/quotation';
import openclawRoutes from './routes/openclaw';
import toolsRoutes from './routes/tools';
import authRoutes from './routes/auth';
import tenderRoutes from './routes/tender';
import { initializeDatabase } from './models/database';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const isProduction = process.env.NODE_ENV === 'production';

// 信任代理（当使用 Nginx 反向代理时）
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// 安全中间件 - Helmet
app.use(helmet({
  contentSecurityPolicy: false, // 由 Nginx 处理 CSP
  crossOriginEmbedderPolicy: false,
}));

// CORS 配置
const corsOrigin = process.env.CORS_ORIGIN || (isProduction ? false : '*');
app.use(cors({
  origin: corsOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// 速率限制配置
const rateLimitEnabled = process.env.RATE_LIMIT_ENABLED === 'true' || isProduction;

// 通用 API 限流
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 分钟
  max: rateLimitEnabled ? 300 : 1000, // 生产环境 300 请求/分钟，开发环境 1000
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: '请求过于频繁，请稍后再试'
  },
  skip: (req) => {
    // 跳过健康检查和进度查询端点的限流
    return req.path === '/health' || req.path.startsWith('/api/tender/progress');
  }
});

// 认证端点更严格的限流
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: rateLimitEnabled ? 5 : 50, // 登录/注册 5 次/15分钟
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: '登录尝试次数过多，请 15 分钟后再试'
  },
  skipFailedRequests: false,
});

// 应用速率限制
app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// 请求体解析
app.use(express.json({ 
  limit: '50mb',
  // 防止原型污染
  reviver: (key, value) => {
    if (key === '__proto__' || key === 'constructor') {
      return undefined;
    }
    return value;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 请求日志中间件（仅开发环境）
if (!isProduction) {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
  });
}

// 安全响应头中间件（补充 Helmet）
app.use((req, res, next) => {
  // 防止 MIME 类型嗅探
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // 防止点击劫持
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  
  // XSS 保护
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // 引用策略
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  next();
});

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  // 静态文件安全头
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
  }
}));

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/products', productRoutes);
app.use('/api/quotation', quotationRoutes);
app.use('/api/openclaw', openclawRoutes);
app.use('/api/tools', toolsRoutes);
app.use('/api/tender', tenderRoutes);

// 健康检查
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在'
  });
});

// 全局错误处理
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('服务器错误:', err);
  
  // 不要向客户端暴露详细错误信息
  res.status(500).json({
    success: false,
    error: isProduction ? '服务器内部错误' : err.message
  });
});

// 初始化数据库并启动服务
async function startServer() {
  try {
    await initializeDatabase();
    console.log('数据库初始化成功');
    
    app.listen(PORT, () => {
      console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
      console.log(`📊 环境: ${isProduction ? 'production' : 'development'}`);
      console.log(`🔒 速率限制: ${rateLimitEnabled ? '已启用' : '已禁用'}`);
    });
  } catch (error) {
    console.error('服务器启动失败:', error);
    process.exit(1);
  }
}

startServer();
