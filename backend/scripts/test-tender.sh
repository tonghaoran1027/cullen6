#!/bin/bash
# AI标书提取功能测试脚本

set -e

API_BASE="https://43.156.119.223/api"
# 使用已登录用户的token（需要替换为实际的token）
TOKEN=""

echo "=== AI标书提取功能测试 ==="
echo ""

# 1. 登录获取token
echo "[1/6] 登录获取token..."
LOGIN_RESP=$(curl -s -k -X POST "${API_BASE}/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email": "harris.tong@foxmail.com", "password": "Pqq19930417!"}')

echo "登录响应: $LOGIN_RESP"
TOKEN=$(echo $LOGIN_RESP | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
    echo "❌ 登录失败，无法获取token"
    exit 1
fi

echo "✅ 登录成功，获取token"
echo ""

# 2. 创建测试文档
echo "[2/6] 创建测试标书文档..."
cat > /tmp/test-tender.txt << 'EOF'
TECHNICAL SPECIFICATIONS FOR SECURITY SYSTEM

1. GENERAL REQUIREMENTS
1.1. Scope of Work
The contractor shall supply, install, and commission a comprehensive security surveillance system.

1.2. System Overview
The system shall include network cameras, video management software, and storage solutions.

2. CAMERA REQUIREMENTS
2.1. Network Cameras
All cameras shall be IP-based with minimum 4MP resolution.

2.2. Camera Types
2.2.1. Fixed Dome Cameras
For indoor surveillance in corridors and offices.

2.2.2. Bullet Cameras
For outdoor perimeter protection with IR illumination.

2.2.3. PTZ Cameras
For wide area coverage with 25x optical zoom and rapid focus capability.

3. VIDEO MANAGEMENT SYSTEM
3.1. Software Requirements
The VMS shall support minimum 1000 cameras with enterprise-grade reliability.

3.2. Analytics Features
Required analytics include motion detection, line crossing, and people counting.

4. STORAGE REQUIREMENTS
4.1. Recording Retention
Minimum 90 days continuous recording at full resolution.

4.2. Storage Architecture
RAID 6 configuration with redundant hot-spare drives.

5. NETWORK INFRASTRUCTURE
5.1. Bandwidth Requirements
Sufficient bandwidth to support all cameras at full frame rate.

5.2. Network Security
VLAN segmentation and encrypted video streams required.
EOF

echo "✅ 测试文档创建成功"
echo ""

# 3. 上传文档
echo "[3/6] 上传标书文档..."
UPLOAD_RESP=$(curl -s -k -X POST "${API_BASE}/tender/upload" \
  -H "Authorization: Bearer ${TOKEN}" \
  -F "file=@/tmp/test-tender.txt")

echo "上传响应: $UPLOAD_RESP"
DOCUMENT_ID=$(echo $UPLOAD_RESP | grep -o '"id":"[^"]*"' | cut -d'"' -f4)

if [ -z "$DOCUMENT_ID" ]; then
    echo "❌ 上传失败"
    exit 1
fi

echo "✅ 文档上传成功，ID: $DOCUMENT_ID"
echo ""

# 4. 分析文档结构
echo "[4/6] 分析文档结构..."
ANALYZE_RESP=$(curl -s -k -X POST "${API_BASE}/tender/analyze/${DOCUMENT_ID}" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json")

echo "分析响应: $ANALYZE_RESP"

if echo "$ANALYZE_RESP" | grep -q "success.*true"; then
    echo "✅ 文档分析成功"
else
    echo "❌ 文档分析失败"
    exit 1
fi
echo ""

# 5. 获取文档结构
echo "[5/6] 获取文档结构..."
STRUCTURE_RESP=$(curl -s -k "${API_BASE}/tender/structure/${DOCUMENT_ID}" \
  -H "Authorization: Bearer ${TOKEN}")

echo "结构响应: $STRUCTURE_RESP"
STRUCTURE_COUNT=$(echo $STRUCTURE_RESP | grep -o '"id"' | wc -l)

echo "✅ 获取到 $STRUCTURE_COUNT 个结构节点"
echo ""

# 6. 测试全选功能
echo "[6/6] 测试全选功能..."
SELECT_RESP=$(curl -s -k -X POST "${API_BASE}/tender/select/${DOCUMENT_ID}" \
  -H "Authorization: Bearer ${TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"selectedIds": ["all"]}')

echo "选择响应: $SELECT_RESP"

if echo "$SELECT_RESP" | grep -q "success.*true"; then
    echo "✅ 全选功能正常"
else
    echo "❌ 全选功能失败"
    exit 1
fi
echo ""

echo "=== 测试完成 ==="
echo "文档ID: $DOCUMENT_ID"
echo ""
