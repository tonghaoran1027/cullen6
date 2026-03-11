# Cullen6 配单平台部署指南

## 快速部署

### 方式一：一键部署脚本

```bash
cd /mnt/okcomputer/output/app
./deploy.sh
```

按提示选择部署方式即可。

---

### 方式二：Docker 直接运行

```bash
# 构建镜像
docker build -t cullen6-pd-platform:latest .

# 运行容器
docker run -d \
  --name cullen6-pd-platform \
  -p 8080:80 \
  --restart unless-stopped \
  cullen6-pd-platform:latest
```

访问: `http://你的服务器IP:8080`

---

### 方式三：Docker Compose

```bash
cd /mnt/okcomputer/output/app

# 启动
docker-compose up -d --build

# 查看日志
docker-compose logs -f

# 停止
docker-compose down
```

---

### 方式四：OpenClaw 部署

#### 1. 构建镜像

```bash
cd /mnt/okcomputer/output/app
docker build -t cullen6-pd-platform:latest .
```

#### 2. 使用 OpenClaw 部署

```bash
# 方式 A: 使用 openclaw.yaml 配置文件
openclaw apply -f openclaw.yaml

# 方式 B: 使用 Docker Compose 格式（如果 OpenClaw 支持）
openclaw compose up -d
```

#### 3. 查看部署状态

```bash
openclaw get pods
openclaw get svc
openclaw get deployments
```

#### 4. 获取访问地址

```bash
openclaw get svc cullen6-pd-platform
```

---

## 配置文件说明

### 端口映射

| 服务 | 容器端口 | 主机端口 |
|------|---------|---------|
| Web | 80 | 8080 |

### 环境变量

如需自定义配置，可在 `docker-compose.yml` 中添加环境变量：

```yaml
environment:
  - NGINX_WORKER_PROCESSES=auto
  - NGINX_WORKER_CONNECTIONS=1024
```

---

## 常见问题

### 1. 端口被占用

修改 `docker-compose.yml` 或运行命令中的端口映射：

```bash
# 将 8080 改为其他端口
docker run -d -p 3000:80 cullen6-pd-platform:latest
```

### 2. 查看日志

```bash
# Docker
docker logs -f cullen6-pd-platform

# Docker Compose
docker-compose logs -f

# OpenClaw
openclaw logs -f deployment/cullen6-pd-platform
```

### 3. 更新部署

```bash
# 拉取最新代码后重新构建
docker-compose down
docker-compose up -d --build

# 或 OpenClaw
openclaw rollout restart deployment/cullen6-pd-platform
```

---

## 文件说明

```
.
├── Dockerfile          # Docker 构建配置
├── nginx.conf          # Nginx 配置
├── docker-compose.yml  # Docker Compose 配置
├── openclaw.yaml       # OpenClaw 部署配置
├── deploy.sh           # 一键部署脚本
└── DEPLOY.md           # 本文件
```

---

## 技术支持

如有问题，请联系: support@cullen6.com
