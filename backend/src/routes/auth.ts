import express from 'express';
import jwt from 'jsonwebtoken';
import { UserModel, User } from '../models/user';
import emailService from '../services/emailService';

const router = express.Router();

// 常量配置
// 生产环境必须设置 JWT_SECRET 环境变量
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn('⚠️ 警告: 未设置 JWT_SECRET 环境变量，使用随机生成的密钥（重启后令牌将失效）');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '2h';
const PASSWORD_MIN_LENGTH = 8; // 提高最小密码长度
const MAX_LOGIN_ATTEMPTS = 5; // 最大登录尝试次数（配合速率限制）

// 使用加密安全的随机密钥（如果未设置环境变量）
const getJwtSecret = () => {
  if (JWT_SECRET) return JWT_SECRET;
  // 生成随机密钥（仅用于开发，生产环境会警告）
  return require('crypto').randomBytes(64).toString('hex');
};

// 错误响应类型
interface ErrorResponse {
  success: false;
  error: string;
}

// 成功响应类型
interface SuccessResponse<T> {
  success: true;
  data?: T;
  message?: string;
}

// 用户信息响应（安全过滤）
interface SafeUserInfo {
  id: number;
  username: string;
  email: string;
  company: string | null;
  phone: string | null;
  role: string;
  created_at: string;
  updated_at?: string;
}

// 提取安全的用户信息
function extractSafeUserInfo(user: User): SafeUserInfo {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    company: user.company,
    phone: user.phone,
    role: user.role,
    created_at: user.created_at,
    updated_at: user.updated_at
  };
}

// 生成JWT Token
function generateToken(user: User): string {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    getJwtSecret(),
    { 
      expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
      issuer: 'cullen6-backend',
      audience: 'cullen6-frontend'
    }
  );
}

const userModel = new UserModel();

// 预编译验证正则
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 密码强度正则：至少8位，包含大小写字母、数字
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
// 用户名正则：字母数字下划线，3-20位
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

// 验证错误返回辅助函数
function validationError(res: express.Response, message: string): void {
  res.status(400).json({ success: false, error: message } as ErrorResponse);
}

// 服务器错误返回辅助函数
function serverError(res: express.Response, message: string, error?: unknown): void {
  console.error(message, error);
  res.status(500).json({ success: false, error: message } as ErrorResponse);
}

// 验证密码强度
function validatePassword(password: string): { valid: boolean; message?: string } {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { 
      valid: false, 
      message: `密码长度至少为${PASSWORD_MIN_LENGTH}位` 
    };
  }
  
  if (!/[a-z]/.test(password)) {
    return { 
      valid: false, 
      message: '密码必须包含至少一个小写字母' 
    };
  }
  
  if (!/[A-Z]/.test(password)) {
    return { 
      valid: false, 
      message: '密码必须包含至少一个大写字母' 
    };
  }
  
  if (!/\d/.test(password)) {
    return { 
      valid: false, 
      message: '密码必须包含至少一个数字' 
    };
  }
  
  return { valid: true };
}

// 发送邮箱验证码（注册时）
router.post('/send-verification-code', async (req, res) => {
  try {
    const { email, username } = req.body;

    if (!email?.trim() || !EMAIL_REGEX.test(email)) {
      return validationError(res, '邮箱格式不正确');
    }

    // 检查邮箱是否已注册
    const existingUser = await userModel.findByEmail(email.trim().toLowerCase());
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: '该邮箱已被注册'
      } as ErrorResponse);
    }

    // 发送验证码
    await emailService.sendVerificationEmail(email.trim().toLowerCase(), username || '新用户');

    res.json({
      success: true,
      message: '验证码已发送，请检查邮箱'
    } as SuccessResponse<unknown>);
  } catch (error) {
    console.error('发送验证码失败:', error);
    res.status(500).json({
      success: false,
      error: '发送验证码失败，请稍后重试'
    } as ErrorResponse);
  }
});

// 验证邮箱验证码
router.post('/verify-email', async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email?.trim() || !code?.trim()) {
      return validationError(res, '邮箱和验证码为必填项');
    }

    const isValid = await emailService.verifyEmailCode(email.trim().toLowerCase(), code.trim());

    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: '验证码无效或已过期'
      } as ErrorResponse);
    }

    res.json({
      success: true,
      message: '邮箱验证成功'
    } as SuccessResponse<unknown>);
  } catch (error) {
    console.error('验证邮箱失败:', error);
    res.status(500).json({
      success: false,
      error: '验证失败，请稍后重试'
    } as ErrorResponse);
  }
});

// 注册接口（邮箱验证版）
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, company, phone, verificationCode } = req.body;

    // 验证必填字段
    if (!username?.trim() || !email?.trim() || !password?.trim()) {
      return validationError(res, '用户名、邮箱和密码为必填项');
    }

    // 验证用户名格式
    if (!USERNAME_REGEX.test(username.trim())) {
      return validationError(res, '用户名只能包含字母、数字和下划线，长度为3-20位');
    }

    // 验证邮箱格式
    if (!EMAIL_REGEX.test(email)) {
      return validationError(res, '邮箱格式不正确');
    }

    // 验证密码强度
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return validationError(res, passwordCheck.message!);
    }

    // 验证公司/电话长度（防止注入）
    if (company && company.length > 100) {
      return validationError(res, '公司名称过长');
    }
    if (phone && phone.length > 20) {
      return validationError(res, '电话格式不正确');
    }

    // 验证邮箱验证码（必填）
    if (!verificationCode) {
      return res.status(400).json({
        success: false,
        error: '请输入邮箱验证码'
      } as ErrorResponse);
    }
    
    const isValidCode = await emailService.verifyEmailCode(email.trim().toLowerCase(), verificationCode);
    if (!isValidCode) {
      return res.status(400).json({
        success: false,
        error: '验证码无效或已过期，请重新获取'
      } as ErrorResponse);
    }

    // 创建用户
    const user = await userModel.createUser({
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
      company: company?.trim() || undefined,
      phone: phone?.trim() || undefined
    });

    // 如果验证了邮箱，标记为已验证
    if (verificationCode) {
      await emailService.markEmailAsVerified(user.email);
    }

    // 生成 JWT token
    const token = generateToken(user);

    res.status(201).json({
      success: true,
      data: {
        token,
        user: extractSafeUserInfo(user)
      }
    } as SuccessResponse<{ token: string; user: SafeUserInfo }>);
  } catch (error) {
    const message = error instanceof Error ? error.message : '注册失败';
    console.error('注册失败:', error);
    res.status(400).json({ success: false, error: message } as ErrorResponse);
  }
});

// 登录接口
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password?.trim()) {
      return validationError(res, '邮箱和密码为必填项');
    }

    // 查找用户（使用小写邮箱）
    const user = await userModel.findByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(401).json({
        success: false,
        error: '邮箱或密码错误'
      } as ErrorResponse);
    }

    // 验证密码
    const isValidPassword = await userModel.verifyPassword(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        error: '邮箱或密码错误'
      } as ErrorResponse);
    }

    // 生成 JWT token
    const token = generateToken(user);

    res.json({
      success: true,
      data: {
        token,
        user: extractSafeUserInfo(user)
      }
    } as SuccessResponse<{ token: string; user: SafeUserInfo }>);
  } catch (error) {
    serverError(res, '登录失败，请稍后重试', error);
  }
});

import type { Request } from 'express';

// 获取当前用户信息
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: '未授权'
      } as ErrorResponse);
    }

    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: '用户不存在'
      } as ErrorResponse);
    }

    res.json({
      success: true,
      data: extractSafeUserInfo(user)
    } as SuccessResponse<SafeUserInfo>);
  } catch (error) {
    serverError(res, '获取用户信息失败', error);
  }
});

// 更新用户信息
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: '未授权'
      } as ErrorResponse);
    }

    const { username, company, phone } = req.body;

    const user = await userModel.updateUser(userId, {
      username: username?.trim(),
      company: company?.trim() || null,
      phone: phone?.trim() || null
    });

    res.json({
      success: true,
      data: extractSafeUserInfo(user)
    } as SuccessResponse<SafeUserInfo>);
  } catch (error) {
    const message = error instanceof Error ? error.message : '更新失败';
    console.error('更新用户信息失败:', error);
    res.status(400).json({ success: false, error: message } as ErrorResponse);
  }
});

// 修改密码
router.put('/password', authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: '未授权'
      } as ErrorResponse);
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return validationError(res, '当前密码和新密码为必填项');
    }

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      return validationError(res, `新密码长度至少为${PASSWORD_MIN_LENGTH}位`);
    }

    // 验证当前密码
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: '用户不存在'
      } as ErrorResponse);
    }

    const isValidPassword = await userModel.verifyPassword(currentPassword, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        error: '当前密码错误'
      } as ErrorResponse);
    }

    // 修改密码
    await userModel.changePassword(userId, newPassword);

    res.json({
      success: true,
      message: '密码修改成功'
    } as SuccessResponse<unknown>);
  } catch (error) {
    serverError(res, '修改密码失败', error);
  }
});

// ========== 密码找回功能 ==========

// 发送密码重置验证码
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email?.trim() || !EMAIL_REGEX.test(email)) {
      return validationError(res, '邮箱格式不正确');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 检查用户是否存在
    const user = await userModel.findByEmail(normalizedEmail);
    if (!user) {
      // 为了安全，不透露邮箱是否存在
      return res.json({
        success: true,
        message: '如果该邮箱已注册，我们将发送密码重置验证码'
      } as SuccessResponse<unknown>);
    }

    // 发送密码重置验证码
    await emailService.sendPasswordResetEmail(normalizedEmail, user.username);

    res.json({
      success: true,
      message: '密码重置验证码已发送，请检查邮箱'
    } as SuccessResponse<unknown>);
  } catch (error) {
    console.error('发送密码重置验证码失败:', error);
    res.status(500).json({
      success: false,
      error: '发送失败，请稍后重试'
    } as ErrorResponse);
  }
});

// 验证密码重置验证码
router.post('/verify-reset-code', async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email?.trim() || !code?.trim()) {
      return validationError(res, '邮箱和验证码为必填项');
    }

    const isValid = await emailService.verifyPasswordResetCode(email.trim().toLowerCase(), code.trim());

    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: '验证码无效或已过期'
      } as ErrorResponse);
    }

    res.json({
      success: true,
      message: '验证码验证成功，请设置新密码'
    } as SuccessResponse<unknown>);
  } catch (error) {
    console.error('验证重置码失败:', error);
    res.status(500).json({
      success: false,
      error: '验证失败，请稍后重试'
    } as ErrorResponse);
  }
});

// 重置密码（使用验证码）
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email?.trim() || !code?.trim() || !newPassword) {
      return validationError(res, '邮箱、验证码和新密码为必填项');
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 验证密码强度
    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
      return validationError(res, passwordCheck.message!);
    }

    // 验证验证码
    const isValidCode = await emailService.verifyPasswordResetCode(normalizedEmail, code.trim());
    if (!isValidCode) {
      return res.status(400).json({
        success: false,
        error: '验证码无效或已过期，请重新获取'
      } as ErrorResponse);
    }

    // 查找用户
    const user = await userModel.findByEmail(normalizedEmail);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: '用户不存在'
      } as ErrorResponse);
    }

    // 修改密码
    await userModel.changePassword(user.id, newPassword);

    res.json({
      success: true,
      message: '密码重置成功，请使用新密码登录'
    } as SuccessResponse<unknown>);
  } catch (error) {
    console.error('重置密码失败:', error);
    res.status(500).json({
      success: false,
      error: '重置失败，请稍后重试'
    } as ErrorResponse);
  }
});

// JWT 认证中间件
export function authenticateToken(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({
      success: false,
      error: '未提供认证令牌'
    } as ErrorResponse);
    return;
  }

  jwt.verify(token, getJwtSecret(), (err: Error | null, decoded: unknown) => {
    if (err) {
      res.status(403).json({
        success: false,
        error: '令牌无效或已过期'
      } as ErrorResponse);
      return;
    }

    const payload = decoded as { userId: number; username: string; role: string };
    req.userId = payload.userId;
    req.username = payload.username;
    req.role = payload.role;
    next();
  });
}

export default router;
export { JWT_SECRET };
