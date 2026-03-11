# Cullen6 配单平台完整部署指南

## 系统架构

```
┌─────────────────────────────────────────────────────────────┐
│                        前端 (React)                          │
│                    端口: 80 (Nginx)                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      后端 (Node.js)                          │
│                    端口: 3001                                │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      SQLite 数据库                           │
└─────────────────────────────────────────────────────────────┘
```

## 快速部署（推荐）

### 方式一：Docker Compose 一键部署

```bash
# 1. 进入项目目录
cd /mnt/okcomputer/output/app

# 2. 创建环境变量文件
cat > backend/.env << 'EOF'
PORT=3001
NODE_ENV=production
DB_PATH=./data/cullen6.db
LLM_PROVIDER=openai
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
CORS_ORIGIN=*
EOF

# 3. 使用 Docker Compose 启动
docker-compose up -d

# 4. 查看日志
docker-compose logs -f
```

访问: http://你的服务器IP

---

### 方式二：OpenClaw 部署

#### 1. 构建镜像

```bash
cd /mnt/okcomputer/output/app

# 构建前端镜像
docker build -t cullen6-web:latest .

# 构建后端镜像
cd backend
docker build -t cullen6-backend:latest .
```

#### 2. 创建 OpenClaw 配置

创建 `k8s-deployment.yaml`:

```yaml
# 前端服务
apiVersion: v1
kind: Service
metadata:
  name: cullen6-web
spec:
  type: LoadBalancer
  ports:
    - port: 80
      targetPort: 80
  selector:
    app: cullen6-web
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cullen6-web
spec:
  replicas: 1
  selector:
    matchLabels:
      app: cullen6-web
  template:
    metadata:
      labels:
        app: cullen6-web
    spec:
      containers:
        - name: web
          image: cullen6-web:latest
          ports:
            - containerPort: 80
---
# 后端服务
apiVersion: v1
kind: Service
metadata:
  name: cullen6-backend
spec:
  type: ClusterIP
  ports:
    - port: 3001
      targetPort: 3001
  selector:
    app: cullen6-backend
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cullen6-backend
spec:
  replicas: 1
  selector:
    matchLabels:
      app: cullen6-backend
  template:
    metadata:
      labels:
        app: cullen6-backend
    spec:
      containers:
        - name: backend
          image: cullen6-backend:latest
          ports:
            - containerPort: 3001
          env:
            - name: OPENAI_API_KEY
              valueFrom:
                secretKeyRef:
                  name: cullen6-secrets
                  key: openai-api-key
          volumeMounts:
            - name: data
              mountPath: /app/data
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: cullen6-data-pvc
```

#### 3. 部署

```bash
# 创建密钥
openclaw create secret generic cullen6-secrets \
  --from-literal=openai-api-key=sk-your-key

# 创建存储卷
openclaw apply -f - << 'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: cullen6-data-pvc
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
EOF

# 部署服务
openclaw apply -f k8s-deployment.yaml

# 查看状态
openclaw get pods
openclaw get svc
```

---

## 分步部署

### 前端部署

```bash
cd /mnt/okcomputer/output/app

# 构建
npm run build

# 方式1: Nginx 部署
cp -r dist /var/www/cullen6
# 配置 Nginx 指向 /var/www/cullen6

# 方式2: Docker 部署
docker build -t cullen6-web:latest .
docker run -d \
  --name cullen6-web \
  -p 80:80 \
  cullen6-web:latest
```

### 后端部署

```bash
cd /mnt/okcomputer/output/app/backend

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 配置 API Key

# 方式1: 直接运行
npm run build
npm start

# 方式2: Docker 部署
docker build -t cullen6-backend:latest .
docker run -d \
  --name cullen6-backend \
  -p 3001:3001 \
  -v $(pwd)/data:/app/data \
  --env-file .env \
  cullen6-backend:latest
```

---

## 配置说明

### 前端环境变量

创建 `frontend/.env.production`:

```env
VITE_API_URL=http://your-backend-url:3001/api
```

### 后端环境变量

```env
# 服务器
PORT=3001
NODE_ENV=production

# 数据库
DB_PATH=./data/cullen6.db

# LLM 配置
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# CORS
CORS_ORIGIN=http://your-frontend-url
```

---

## LLM 配置选项

### OpenAI (推荐)

```env
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-your-key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

### 阿里云通义千问

```env
LLM_PROVIDER=qwen
DASHSCOPE_API_KEY=sk-your-key
```

### 智谱AI

```env
LLM_PROVIDER=glm
ZHIPU_API_KEY=your-key
```

---

## 数据持久化

### 数据库文件

SQLite 数据库默认存储在 `backend/data/cullen6.db`

**Docker 部署时务必挂载数据卷：**

```yaml
volumes:
  - ./data:/app/data
```

### 备份数据

```bash
# 备份数据库
cp backend/data/cullen6.db backup/cullen6-$(date +%Y%m%d).db

# 恢复数据库
cp backup/cullen6-20240101.db backend/data/cullen6.db
```

---

## 扩展产品数据

### 通过 API 导入

```bash
# 示例：导入产品
curl -X POST http://localhost:3001/api/admin/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "新产品",
    "model": "MODEL-001",
    "brand": "海康威视",
    "category": "前端采集",
    "price": 500
  }'
```

### 直接操作数据库

```bash
sqlite3 backend/data/cullen6.db

INSERT INTO products (id, name, model, brand, category, specs, price, stock)
VALUES ('100', '测试产品', 'TEST-001', '品牌', '类目', '{"key":"value"}', 1000, 100);
```

---

## 监控与日志

### 查看日志

```bash
# Docker
docker logs -f cullen6-web
docker logs -f cullen6-backend

# Docker Compose
docker-compose logs -f

# OpenClaw
openclaw logs -f deployment/cullen6-web
openclaw logs -f deployment/cullen6-backend
```

### 健康检查

```bash
# 前端
curl http://localhost/

# 后端
curl http://localhost:3001/health
```

---

## 常见问题

### 1. 前端无法连接后端

检查：
- 后端服务是否正常运行
- `VITE_API_URL` 配置是否正确
- 防火墙是否放行 3001 端口

### 2. LLM 调用失败

检查：
- API Key 是否正确
- 网络是否可以访问 LLM 服务
- 查看后端日志获取详细错误

### 3. 文件上传失败

检查：
- 上传文件大小是否超过限制（默认 50MB）
- 文件格式是否受支持

### 4. 数据库锁定

SQLite 并发性能有限，高并发场景请切换到 PostgreSQL。

---

## 更新部署

```bash
# 拉取最新代码
git pull

# 重新构建
docker-compose down
docker-compose up -d --build

# 或 OpenClaw
openclaw rollout restart deployment/cullen6-web
openclaw rollout restart deployment/cullen6-backend
```

---

## 技术支持

如有问题，请联系: support@cullen6.com
