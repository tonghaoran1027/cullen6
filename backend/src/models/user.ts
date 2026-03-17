import { getDb } from './database';
import bcrypt from 'bcryptjs';

export interface User {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  company: string | null;
  phone: string | null;
  role: 'user' | 'admin';
  created_at: string;
  updated_at: string;
}

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  company?: string;
  phone?: string;
}

export class UserModel {
  // 创建用户
  async createUser(input: CreateUserInput): Promise<User> {
    const { username, email, password, company, phone } = input;
    
    // 密码加密
    const passwordHash = await bcrypt.hash(password, 10);

    try {
      const db = getDb();
      const result = await db.run(
        `INSERT INTO users (username, email, password_hash, company, phone) VALUES (?, ?, ?, ?, ?)`,
        [username, email, passwordHash, company || null, phone || null]
      );
      
      const user = await this.findById(result.lastID as number);
      if (!user) throw new Error('创建用户失败');
      return user;
    } catch (error: any) {
      if (error.message.includes('UNIQUE constraint failed')) {
        if (error.message.includes('users.username')) {
          throw new Error('用户名已存在');
        }
        if (error.message.includes('users.email')) {
          throw new Error('邮箱已被注册');
        }
      }
      throw error;
    }
  }

  // 根据ID查找用户
  async findById(id: number): Promise<User | undefined> {
    const db = getDb();
    return db.get<User>('SELECT * FROM users WHERE id = ?', [id]);
  }

  // 根据邮箱查找用户
  async findByEmail(email: string): Promise<User | undefined> {
    const db = getDb();
    return db.get<User>('SELECT * FROM users WHERE email = ?', [email]);
  }

  // 根据用户名查找用户
  async findByUsername(username: string): Promise<User | undefined> {
    const db = getDb();
    return db.get<User>('SELECT * FROM users WHERE username = ?', [username]);
  }

  // 验证密码
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // 更新用户信息
  async updateUser(id: number, updates: Partial<Omit<User, 'id' | 'created_at'>>): Promise<User> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.username) {
      fields.push('username = ?');
      values.push(updates.username);
    }
    if (updates.email) {
      fields.push('email = ?');
      values.push(updates.email);
    }
    if (updates.company !== undefined) {
      fields.push('company = ?');
      values.push(updates.company);
    }
    if (updates.phone !== undefined) {
      fields.push('phone = ?');
      values.push(updates.phone);
    }
    if (updates.role) {
      fields.push('role = ?');
      values.push(updates.role);
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const db = getDb();
    await db.run(
      `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    
    const user = await this.findById(id);
    if (!user) throw new Error('用户不存在');
    return user;
  }

  // 修改密码
  async changePassword(id: number, newPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const db = getDb();
    await db.run(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [passwordHash, id]
    );
  }
}
