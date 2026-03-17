#!/bin/bash

# Cullen6 安全部署脚本
# 支持 HTTPS、HTTP/2、速率限制等安全功能

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  Cullen6 安全部署脚本${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# 检查是否在项目目录
if [ ! -f "docker-compose.secure.yml" ]; then
    echo -e "${RED}错误: 请在项目根目录运行此脚本${NC}"
    exit 1
fi

# 检查 Docker
if ! command -v docker &> /dev/null; then
    echo -e "${RED}错误: Docker 未安装${NC}"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}错误: Docker Compose 未安装${NC}"
    exit 1
fi

# 检查环境变量文件
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}警告: 未找到 .env 文件${NC}"
    echo -e "正在从 .env.example 创建..."
    cp .env.example .env
    echo -e "${YELLOW}请编辑 .env 文件配置必要的环境变量（特别是 JWT_SECRET）${NC}"
    echo ""
    read -p "按回车键继续..."
fi

# 检查 SSL 证书
if [ ! -f "ssl/server.crt" ] || [ ! -f "ssl/server.key" ]; then
    echo -e "${YELLOW}未找到 SSL 证书，正在生成自签名证书...${NC}"
    mkdir -p ssl
    
    # 生成自签名证书
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout ssl/server.key -out ssl/server.crt \
        -subj "/C=CN/ST=Beijing/L=Beijing/O=Cullen6/CN=localhost" \
        -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1" 2>/dev/null
    
    chmod 600 ssl/server.key
    chmod 644 ssl/server.crt
    
    echo -e "${GREEN}自签名证书生成完成${NC}"
    echo -e "${YELLOW}注意: 生产环境请替换为正式 SSL 证书${NC}"
else
    echo -e "${GREEN}SSL 证书已存在${NC}"
fi

echo ""
echo -e "${GREEN}构建 Docker 镜像...${NC}"
docker-compose -f docker-compose.secure.yml build

echo ""
echo -e "${GREEN}启动服务...${NC}"
docker-compose -f docker-compose.secure.yml down 2>/dev/null || true
docker-compose -f docker-compose.secure.yml up -d

echo ""
echo -e "${GREEN}等待服务启动...${NC}"
sleep 5

# 检查服务状态
echo ""
echo -e "${GREEN}检查服务状态...${NC}"

# 检查前端
if curl -sf http://localhost/health > /dev/null; then
    echo -e "${GREEN}✓ 前端服务运行正常${NC}"
else
    echo -e "${RED}✗ 前端服务启动失败${NC}"
fi

# 检查后端
if curl -sf http://localhost:3001/health > /dev/null; then
    echo -e "${GREEN}✓ 后端服务运行正常${NC}"
else
    echo -e "${RED}✗ 后端服务启动失败${NC}"
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  部署完成！${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "访问地址:"
echo "  - HTTP:  http://localhost (会自动跳转到 HTTPS)"
echo "  - HTTPS: https://localhost"
echo ""
echo "注意: 使用自签名证书时，浏览器会显示安全警告，"
echo "      这是正常的，点击'高级'->'继续访问'即可"
echo ""
echo "查看日志:"
echo "  docker-compose -f docker-compose.secure.yml logs -f"
echo ""
echo "停止服务:"
echo "  docker-compose -f docker-compose.secure.yml down"
echo ""
