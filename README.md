# Cullen6 - 智能安防配单平台

基于 AI 的智能安防产品选型配单系统。

## 功能特性

- 🤖 AI 智能配单助手
- 📄 标书文件智能解析
- 📊 产品智能匹配
- 💬 实时对话交互
- 📈 配单方案生成

## 快速开始

### 环境要求

- Node.js 20+
- Docker & Docker Compose
- OpenAI API Key

### 安装

1. 克隆项目
```bash
cd /opt/cullen6_v2
```

2. 配置环境变量
```bash
cp .env.example .env
# 编辑 .env 文件，设置必要的环境变量
```

3. 安全部署（推荐）
```bash
./deploy-secure.sh
```

或者手动部署：
```bash
# 生成 SSL 证书（测试环境）
mkdir -p ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout ssl/server.key -out ssl/server.crt \
    -subj "/C=CN/ST=Beijing/L=Beijing/O=Cullen6/CN=localhost"

# 启动服务
docker-compose -f docker-compose.secure.yml up -d
```

4. 访问应用
- HTTP: http://localhost (自动跳转到 HTTPS)
- HTTPS: https://localhost

## 安全特性

本项目已实现企业级安全防护：

### HTTPS/HTTP2
- SSL/TLS 加密通信
- HTTP/2 支持
- HTTP 自动跳转 HTTPS

### 安全响应头
- HSTS (HTTP Strict Transport Security)
- X-Content-Type-Options
- X-Frame-Options
- X-XSS-Protection
- Content-Security-Policy
- Referrer-Policy

### 后端安全
- 速率限制（Rate Limiting）
- 输入验证和过滤
- 强密码策略
- JWT 安全认证
- CORS 跨域控制
- Helmet 安全中间件

### 认证安全
- 密码强度要求（8位以上，包含大小写字母和数字）
- 登录尝试限制（15分钟内5次）
- JWT 令牌过期机制
- 安全的会话管理

更多安全信息请参阅 [SECURITY.md](SECURITY.md)。

## 开发

### 后端开发

```bash
cd backend
npm install
npm run dev
```

### 前端开发

```bash
npm install
npm run dev
```

## 测试 HTTPS

```bash
./test-https.sh
```

## 生产环境部署

### 使用 Let's Encrypt 证书

1. 安装 certbot
```bash
sudo apt-get install certbot
```

2. 获取证书
```bash
sudo certbot certonly --standalone -d your-domain.com
```

3. 复制证书
```bash
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem ssl/server.crt
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem ssl/server.key
sudo chmod 644 ssl/server.crt
sudo chmod 600 ssl/server.key
```

4. 更新环境变量
```bash
# 编辑 .env 文件
JWT_SECRET=your-strong-secret-key
CORS_ORIGIN=https://your-domain.com
RATE_LIMIT_ENABLED=true
```

5. 部署
```bash
./deploy-secure.sh
```

## 目录结构

```
.
├── backend/              # 后端服务
│   ├── src/             # 源代码
│   ├── data/            # 数据库
│   └── Dockerfile
├── src/                  # 前端源代码
├── ssl/                  # SSL 证书
├── docker-compose.yml    # 标准部署配置
├── docker-compose.secure.yml  # 安全部署配置
├── nginx.conf           # Nginx 标准配置
├── nginx-secure.conf    # Nginx 安全配置
├── deploy-secure.sh     # 安全部署脚本
├── test-https.sh        # HTTPS 测试脚本
└── SECURITY.md          # 安全文档
```

## 技术栈

- **前端**: React + TypeScript + Vite + Tailwind CSS
- **后端**: Node.js + Express + SQLite
- **AI**: OpenAI GPT-4
- **部署**: Docker + Nginx

## 许可证

MIT License
