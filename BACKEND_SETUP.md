# Cullen6 后端服务部署指南

## 功能概述

后端服务提供以下核心功能：

1. **AI对话** - 基于LLM的智能配单对话
2. **文件解析** - 支持PDF/Word/Excel/图片的标书解析
3. **产品匹配** - 智能匹配安防产品
4. **配单生成** - 生成完整的配单方案并导出Excel

## 技术栈

- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **Database**: SQLite (可扩展至PostgreSQL/MySQL)
- **LLM**: OpenAI / 通义千问 / 智谱AI
- **File Parsing**: pdf-parse, mammoth, xlsx, tesseract.js

## 快速开始

### 1. 安装依赖

```bash
cd /mnt/okcomputer/output/app/backend
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 文件，配置你的API密钥
```

### 3. 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm run build
npm start
```

服务将运行在 http://localhost:3001

## API 文档

### 对话相关

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/chat/conversations | 创建新对话 |
| GET | /api/chat/conversations | 获取对话列表 |
| GET | /api/chat/conversations/:id | 获取对话详情 |
| POST | /api/chat/conversations/:id/messages | 发送消息 |
| POST | /api/chat/conversations/:id/quotation | 生成配单 |
| DELETE | /api/chat/conversations/:id | 删除对话 |

### 文件上传

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/upload | 上传并解析文件 |

### 产品查询

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/products | 获取产品列表 |
| GET | /api/products/:id | 获取产品详情 |
| POST | /api/products/match | 智能匹配产品 |
| GET | /api/products/categories/list | 获取产品类目 |
| GET | /api/products/brands/list | 获取品牌列表 |

### 配单管理

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/quotation | 获取配单列表 |
| GET | /api/quotation/:id | 获取配单详情 |
| POST | /api/quotation | 创建配单 |
| GET | /api/quotation/:id/export | 导出配单 |
| PUT | /api/quotation/:id | 更新配单 |
| DELETE | /api/quotation/:id | 删除配单 |

## Docker 部署

### 使用 Docker Compose

```bash
cd /mnt/okcomputer/output/app

# 编辑 docker-compose.yml，添加后端服务
# 然后启动
docker-compose up -d
```

### 单独部署后端

```bash
cd /mnt/okcomputer/output/app/backend

# 构建镜像
docker build -t cullen6-backend:latest .

# 运行容器
docker run -d \
  --name cullen6-backend \
  -p 3001:3001 \
  -v $(pwd)/data:/app/data \
  --env-file .env \
  cullen6-backend:latest
```

## OpenClaw 部署

创建 `backend-openclaw.yaml`:

```yaml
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

部署：

```bash
# 创建密钥
openclaw create secret generic cullen6-secrets \
  --from-literal=openai-api-key=your_api_key

# 部署
openclaw apply -f backend-openclaw.yaml
```

## 扩展产品数据

当前数据库包含示例产品，你可以通过以下方式扩展：

### 方式1: 直接操作数据库

```bash
# 使用 SQLite 命令行
sqlite3 data/cullen6.db

# 插入新产品
INSERT INTO products (id, name, model, brand, category, subcategory, specs, price, stock, description)
VALUES ('100', '产品名称', '型号', '品牌', '类目', '子类目', '{"key":"value"}', 1000, 100, '描述');
```

### 方式2: 创建导入脚本

```javascript
// scripts/import-products.js
const { getDb } = require('../src/models/database');

async function importProducts(products) {
  const db = getDb();
  for (const product of products) {
    await db.run(
      `INSERT OR REPLACE INTO products ...`,
      [...]
    );
  }
}
```

## LLM 配置

### OpenAI (推荐)

```env
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

### 阿里云通义千问

```env
LLM_PROVIDER=qwen
DASHSCOPE_API_KEY=sk-...
```

### 智谱AI

```env
LLM_PROVIDER=glm
ZHIPU_API_KEY=...
```

## 性能优化

1. **数据库**: 生产环境建议使用 PostgreSQL
2. **缓存**: 添加 Redis 缓存产品数据
3. **向量检索**: 集成 Pinecone/Milvus 进行语义搜索
4. **文件存储**: 使用对象存储（OSS/S3）存储上传的文件

## 监控与日志

```bash
# 查看日志
docker logs -f cullen6-backend

# 或 OpenClaw
openclaw logs -f deployment/cullen6-backend
```

## 常见问题

### 1. LLM API 调用失败

- 检查 API Key 是否正确
- 确认网络可以访问 LLM 服务
- 查看日志获取详细错误信息

### 2. 文件解析失败

- 确认文件格式受支持
- 检查文件是否损坏
- OCR 需要较多内存，确保服务器资源充足

### 3. 数据库锁定

SQLite 并发性能有限，高并发场景请切换到 PostgreSQL。
