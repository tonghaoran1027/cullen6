#!/bin/bash

# Cullen6 配单平台部署脚本
# 支持 Docker / Docker Compose / OpenClaw

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Cullen6 用功小子配单平台部署脚本${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# 检查 Docker
if ! command -v docker &> /dev/null; then
    echo -e "${RED}错误: Docker 未安装${NC}"
    echo "请先安装 Docker: https://docs.docker.com/get-docker/"
    exit 1
fi

echo -e "${GREEN}✓ Docker 已安装${NC}"

# 显示部署选项
echo ""
echo "请选择部署方式:"
echo "  1) Docker 直接运行"
echo "  2) Docker Compose"
echo "  3) OpenClaw"
echo ""
read -p "请输入选项 (1-3): " choice

case $choice in
    1)
        echo ""
        echo -e "${YELLOW}使用 Docker 直接部署...${NC}"
        
        # 构建镜像
        echo "构建 Docker 镜像..."
        docker build -t cullen6-pd-platform:latest .
        
        # 停止旧容器
        echo "停止旧容器..."
        docker stop cullen6-pd-platform 2>/dev/null || true
        docker rm cullen6-pd-platform 2>/dev/null || true
        
        # 运行新容器
        echo "启动新容器..."
        docker run -d \
            --name cullen6-pd-platform \
            -p 8080:80 \
            --restart unless-stopped \
            cullen6-pd-platform:latest
        
        echo ""
        echo -e "${GREEN}========================================${NC}"
        echo -e "${GREEN}  部署成功!${NC}"
        echo -e "${GREEN}========================================${NC}"
        echo ""
        echo -e "访问地址: ${BLUE}http://$(hostname -I | awk '{print $1}'):8080${NC}"
        echo ""
        echo "查看日志: docker logs -f cullen6-pd-platform"
        echo "停止服务: docker stop cullen6-pd-platform"
        ;;
        
    2)
        echo ""
        echo -e "${YELLOW}使用 Docker Compose 部署...${NC}"
        
        # 检查 docker-compose
        if ! command -v docker-compose &> /dev/null; then
            echo -e "${RED}错误: docker-compose 未安装${NC}"
            echo "请先安装 docker-compose"
            exit 1
        fi
        
        # 构建并启动
        docker-compose down 2>/dev/null || true
        docker-compose up -d --build
        
        echo ""
        echo -e "${GREEN}========================================${NC}"
        echo -e "${GREEN}  部署成功!${NC}"
        echo -e "${GREEN}========================================${NC}"
        echo ""
        echo -e "访问地址: ${BLUE}http://$(hostname -I | awk '{print $1}'):8080${NC}"
        echo ""
        echo "查看日志: docker-compose logs -f"
        echo "停止服务: docker-compose down"
        ;;
        
    3)
        echo ""
        echo -e "${YELLOW}使用 OpenClaw 部署...${NC}"
        
        # 检查 openclaw
        if ! command -v openclaw &> /dev/null; then
            echo -e "${RED}错误: OpenClaw CLI 未找到${NC}"
            echo "请确保 OpenClaw 已正确安装"
            exit 1
        fi
        
        # 构建镜像
        echo "构建 Docker 镜像..."
        docker build -t cullen6-pd-platform:latest .
        
        # 应用 OpenClaw 配置
        echo "应用 OpenClaw 配置..."
        openclaw apply -f openclaw.yaml
        
        echo ""
        echo -e "${GREEN}========================================${NC}"
        echo -e "${GREEN}  OpenClaw 部署成功!${NC}"
        echo -e "${GREEN}========================================${NC}"
        echo ""
        echo "查看状态: openclaw get pods"
        echo "查看服务: openclaw get svc"
        ;;
        
    *)
        echo -e "${RED}错误: 无效选项${NC}"
        exit 1
        ;;
esac

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  部署完成!${NC}"
echo -e "${BLUE}========================================${NC}"
