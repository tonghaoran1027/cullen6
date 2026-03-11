# 后端服务 Dockerfile - 使用 Debian 基础镜像避免兼容性问题
FROM node:20-slim

WORKDIR /app

# 安装系统依赖
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    libcairo2-dev \
    libpango1.0-dev \
    libpng-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    wget \
    && rm -rf /var/lib/apt/lists/*

# 复制依赖文件
COPY package*.json ./
RUN npm ci --omit=dev

# 复制源代码
COPY . .

# 创建数据目录
RUN mkdir -p data

# 构建
RUN npm run build

# 暴露端口
EXPOSE 3001

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/health || exit 1

# 启动命令
CMD ["node", "dist/index.js"]
