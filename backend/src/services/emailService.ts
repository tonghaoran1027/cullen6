import nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database';

// 邮件配置
const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587');
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_FROM = process.env.SMTP_FROM || 'noreply@cullen6.com';
const APP_URL = process.env.APP_URL || 'https://43.156.119.223';

// 验证码有效期（分钟）
const CODE_EXPIRY_MINUTES = 30;

// 创建邮件发送器
const createTransport = () => {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.warn('[Email] 邮件服务未配置，将使用控制台输出模式');
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
};

const transporter = createTransport();

/**
 * 生成6位数字验证码
 */
function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * 保存验证码到数据库
 */
async function saveVerificationCode(email: string, code: string, type: 'email_verify' | 'password_reset'): Promise<void> {
  const db = getDb();
  
  // 先将该邮箱该类型的旧验证码标记为已使用
  await db.run(
    `UPDATE verification_codes SET used = 1 WHERE email = ? AND type = ? AND used = 0`,
    [email, type]
  );
  
  // 插入新验证码
  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + CODE_EXPIRY_MINUTES);
  
  await db.run(
    `INSERT INTO verification_codes (email, code, type, expires_at) VALUES (?, ?, ?, ?)`,
    [email, code, type, expiresAt.toISOString()]
  );
}

/**
 * 验证验证码
 */
async function verifyCode(email: string, code: string, type: 'email_verify' | 'password_reset'): Promise<boolean> {
  const db = getDb();
  
  const record = await db.get(
    `SELECT * FROM verification_codes 
     WHERE email = ? AND code = ? AND type = ? AND used = 0 AND expires_at > datetime('now')
     ORDER BY created_at DESC LIMIT 1`,
    [email, code, type]
  );
  
  if (!record) {
    return false;
  }
  
  // 标记为已使用
  await db.run(
    `UPDATE verification_codes SET used = 1 WHERE id = ?`,
    [record.id]
  );
  
  return true;
}

/**
 * 发送邮件（实际发送或控制台输出）
 */
async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (!transporter) {
    // 开发模式：输出到控制台
    console.log('\n========== 邮件内容（开发模式）==========');
    console.log(`收件人: ${to}`);
    console.log(`主题: ${subject}`);
    console.log('内容:', html);
    console.log('========================================\n');
    return;
  }

  await transporter.sendMail({
    from: SMTP_FROM,
    to,
    subject,
    html,
  });
}

/**
 * 发送邮箱验证邮件
 */
export async function sendVerificationEmail(email: string, username: string): Promise<string> {
  const code = generateCode();
  await saveVerificationCode(email, code, 'email_verify');
  
  const subject = 'Cullen6 - 邮箱验证';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #333;">欢迎注册 Cullen6 用功小子配单平台</h2>
      <p>您好 ${username}，</p>
      <p>感谢您注册我们的平台。请使用以下验证码完成邮箱验证：</p>
      <div style="background: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px;">
        <span style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 8px;">${code}</span>
      </div>
      <p>验证码有效期为 ${CODE_EXPIRY_MINUTES} 分钟。</p>
      <p style="color: #666; font-size: 12px;">如果这不是您本人的操作，请忽略此邮件。</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #999; font-size: 12px;">Cullen6 用功小子配单平台</p>
    </div>
  `;
  
  await sendEmail(email, subject, html);
  return code;
}

/**
 * 发送密码重置邮件
 */
export async function sendPasswordResetEmail(email: string, username: string): Promise<string> {
  const code = generateCode();
  await saveVerificationCode(email, code, 'password_reset');
  
  const subject = 'Cullen6 - 密码重置';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #333;">Cullen6 密码重置</h2>
      <p>您好 ${username}，</p>
      <p>您收到了这封邮件是因为您（或其他人）请求重置您的账户密码。</p>
      <p>请使用以下验证码完成密码重置：</p>
      <div style="background: #f5f5f5; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px;">
        <span style="font-size: 32px; font-weight: bold; color: #dc2626; letter-spacing: 8px;">${code}</span>
      </div>
      <p>验证码有效期为 ${CODE_EXPIRY_MINUTES} 分钟。</p>
      <p style="color: #666; font-size: 12px;">如果这不是您本人的操作，请忽略此邮件，您的密码将保持不变。</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #999; font-size: 12px;">Cullen6 用功小子配单平台</p>
    </div>
  `;
  
  await sendEmail(email, subject, html);
  return code;
}

/**
 * 验证邮箱验证码
 */
export async function verifyEmailCode(email: string, code: string): Promise<boolean> {
  return verifyCode(email, code, 'email_verify');
}

/**
 * 验证密码重置验证码
 */
export async function verifyPasswordResetCode(email: string, code: string): Promise<boolean> {
  return verifyCode(email, code, 'password_reset');
}

/**
 * 标记邮箱为已验证
 */
export async function markEmailAsVerified(email: string): Promise<void> {
  const db = getDb();
  await db.run(
    `UPDATE users SET email_verified = 1, email_verified_at = datetime('now') WHERE email = ?`,
    [email]
  );
}

export default {
  sendVerificationEmail,
  sendPasswordResetEmail,
  verifyEmailCode,
  verifyPasswordResetCode,
  markEmailAsVerified,
};
