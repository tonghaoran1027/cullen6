# Cullen6 安全部署指南

## 已实施的安全措施

### 1. HTTPS/HTTP2 支持
- 使用 SSL/TLS 证书加密所有通信
- 支持 HTTP/2 提升性能
- HTTP 自动重定向到 HTTPS

### 2. 安全响应头
- **HSTS**: 强制浏览器使用 HTTPS
- **X-Content-Type-Options**: 防止 MIME 类型嗅探
- **X-Frame-Options**: 防止点击劫持
- **X-XSS-Protection**: XSS 攻击防护
- **CSP**: 内容安全策略
- **Referrer-Policy**: 控制引用信息

### 3. 后端安全
- **速率限制**: 防止暴力破解和 DDoS
- **Helmet**: 基础安全中间件
- **输入验证**: 增强的密码策略和输入校验
- **CORS**: 跨域请求控制

### 4. 认证安全
- **JWT**: 带发行者和受众的令牌
- **强密码策略**: 至少8位，包含大小写字母和数字
- **登录限流**: 15分钟内最多5次尝试

## 部署步骤

### 方式一：使用自签名证书（开发/测试）

```bash
cd /opt/cullen6_v2

# 生成自签名证书
mkdir -p ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout ssl/server.key -out ssl/server.crt \
  -subj "/C=CN/ST=Beijing/L=Beijing/O=Cullen6/CN=localhost"

# 使用安全配置启动
docker-compose -f docker-compose.secure.yml up -d
```

### 方式二：使用 Let's Encrypt（生产环境推荐）

```bash
# 1. 安装 certbot
sudo apt-get install certbot

# 2. 获取证书
sudo certbot certonly --standalone -d your-domain.com

# 3. 复制证书到项目目录
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem ssl/server.crt
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem ssl/server.key
sudo chmod 644 ssl/server.crt
sudo chmod 600 ssl/server.key

# 4. 更新 docker-compose.secure.yml 中的域名配置
# 5. 启动服务
docker-compose -f docker-compose.secure.yml up -d
```

### 方式三：使用现有证书

将你的证书文件复制到 `ssl/` 目录：
- `ssl/server.crt` - 证书文件
- `ssl/server.key` - 私钥文件

## 环境变量配置

复制 `.env.example` 为 `.env` 并修改：

```bash
cp .env.example .env
# 编辑 .env 文件
```

关键配置项：
- `JWT_SECRET`: 生产环境必须设置强密钥
- `CORS_ORIGIN`: 设置为你的域名
- `RATE_LIMIT_ENABLED`: 生产环境启用
- `TRUST_PROXY`: 使用 Nginx 时启用

## 安全验证

### 1. 检查 HTTPS
访问 `https://your-domain.com`，确认：
- 浏览器显示安全锁图标
- 证书有效

### 2. 检查安全头
```bash
curl -I https://your-domain.com
```
确认响应头包含：
- `strict-transport-security`
- `x-content-type-options`
- `x-frame-options`
- `content-security-policy`

### 3. 检查 HTTP 跳转
```bash
curl -I http://your-domain.com
```
确认返回 `301` 重定向到 HTTPS

### 4. 检查速率限制
```bash
# 快速发送多个请求测试限流
for i in {1..10}; do
  curl -s http://your-domain.com/api/auth/login
done
```

## 证书续期（Let's Encrypt）

Let's Encrypt 证书有效期为 90 天，设置自动续期：

```bash
# 添加到 crontab
0 3 * * * certbot renew --quiet --deploy-hook "cp /etc/letsencrypt/live/your-domain.com/fullchain.pem /opt/cullen6_v2/ssl/server.crt && cp /etc/letsencrypt/live/your-domain.com/privkey.pem /opt/cullen6_v2/ssl/server.key && docker restart cullen6-web"
```

## 安全建议

1. **定期更新依赖**: `npm audit fix`
2. **监控日志**: 定期检查异常访问
3. **备份数据**: 定期备份数据库
4. **使用 WAF**: 生产环境考虑使用 Cloudflare 等 WAF
5. **安全扫描**: 使用工具定期扫描漏洞
