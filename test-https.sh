#!/bin/bash

# HTTPS 安全测试脚本

set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  HTTPS 安全测试${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

HOST="${1:-localhost}"

echo "测试地址: $HOST"
echo ""

# 测试 1: HTTP 跳转 HTTPS
echo -e "${YELLOW}[测试 1] HTTP 跳转到 HTTPS${NC}"
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -I http://$HOST 2>/dev/null || echo "000")
if [ "$HTTP_STATUS" = "301" ] || [ "$HTTP_STATUS" = "308" ]; then
    echo -e "${GREEN}✓ HTTP 跳转正常工作 (状态码: $HTTP_STATUS)${NC}"
else
    echo -e "${YELLOW}⚠ HTTP 状态码: $HTTP_STATUS (期望 301 或 308)${NC}"
fi
echo ""

# 测试 2: HTTPS 访问
echo -e "${YELLOW}[测试 2] HTTPS 访问${NC}"
if curl -sf -k https://$HOST/health > /dev/null 2>&1; then
    echo -e "${GREEN}✓ HTTPS 访问正常${NC}"
else
    echo -e "${RED}✗ HTTPS 访问失败${NC}"
fi
echo ""

# 测试 3: 安全响应头
echo -e "${YELLOW}[测试 3] 安全响应头${NC}"
HEADERS=$(curl -s -k -I https://$HOST 2>/dev/null || echo "")

check_header() {
    if echo "$HEADERS" | grep -qi "$1"; then
        echo -e "${GREEN}✓ $1${NC}"
    else
        echo -e "${RED}✗ $1 (缺失)${NC}"
    fi
}

check_header "strict-transport-security"
check_header "x-content-type-options"
check_header "x-frame-options"
check_header "x-xss-protection"
check_header "content-security-policy"
echo ""

# 测试 4: API 访问
echo -e "${YELLOW}[测试 4] API 访问${NC}"
if curl -sf -k https://$HOST/api/auth/register \
    -H "Content-Type: application/json" \
    -d '{"username":"testuser","email":"test@example.com","password":"Test123456"}' > /dev/null 2>&1; then
    echo -e "${GREEN}✓ API 注册接口正常${NC}"
else
    echo -e "${RED}✗ API 访问失败${NC}"
fi
echo ""

# 测试 5: 速率限制
echo -e "${YELLOW}[测试 5] 速率限制${NC}"
echo "发送 10 个快速请求测试限流..."
for i in {1..10}; do
    STATUS=$(curl -s -o /dev/null -w "%{http_code}" -k https://$HOST/health 2>/dev/null || echo "000")
    if [ "$STATUS" = "429" ]; then
        echo -e "${GREEN}✓ 速率限制生效 (收到 429 Too Many Requests)${NC}"
        break
    fi
done
echo ""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  测试完成${NC}"
echo -e "${GREEN}========================================${NC}"
