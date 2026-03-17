import { api } from './api';

export interface User {
  id: number;
  username: string;
  email: string;
  company?: string;
  phone?: string;
  role: 'user' | 'admin';
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  company?: string;
  phone?: string;
  verificationCode?: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  newPassword: string;
}

export interface VerifyCodeInput {
  email: string;
  code: string;
}

const TOKEN_KEY = 'cullen6_token';
const USER_KEY = 'cullen6_user';

interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export const authService = {
  // 注册
  async register(data: RegisterInput): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', data);
    const result = response as unknown as ApiResponse<AuthResponse>;
    if (!result.success) {
      throw new Error(result.error || '注册失败');
    }
    this.setAuth(result.data);
    return result.data;
  },

  // 登录
  async login(data: LoginInput): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', data);
    const result = response as unknown as ApiResponse<AuthResponse>;
    if (!result.success) {
      throw new Error(result.error || '登录失败');
    }
    this.setAuth(result.data);
    return result.data;
  },

  // 登出
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  // 获取当前用户信息
  async getCurrentUser(): Promise<User | null> {
    const token = this.getToken();
    if (!token) return null;

    try {
      const response = await api.get<User>('/auth/me');
      const result = response as unknown as ApiResponse<User>;
      if (result.success) {
        localStorage.setItem(USER_KEY, JSON.stringify(result.data));
        return result.data;
      }
      return null;
    } catch (error) {
      this.logout();
      return null;
    }
  },

  // 更新用户信息
  async updateProfile(data: Partial<User>): Promise<User> {
    const response = await api.put<User>('/auth/profile', data);
    const result = response as unknown as ApiResponse<User>;
    if (result.success) {
      localStorage.setItem(USER_KEY, JSON.stringify(result.data));
    }
    return result.data;
  },

  // 修改密码
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.put('/auth/password', { currentPassword, newPassword });
  },

  // 发送邮箱验证码（注册时）
  async sendVerificationCode(email: string, username: string): Promise<void> {
    const response = await api.post('/auth/send-verification-code', { email, username });
    const result = response as unknown as ApiResponse<void>;
    if (!result.success) {
      throw new Error(result.error || '发送验证码失败');
    }
  },

  // 验证邮箱验证码
  async verifyEmailCode(email: string, code: string): Promise<void> {
    const response = await api.post('/auth/verify-email', { email, code });
    const result = response as unknown as ApiResponse<void>;
    if (!result.success) {
      throw new Error(result.error || '验证码无效');
    }
  },

  // 忘记密码 - 发送重置验证码
  async forgotPassword(email: string): Promise<void> {
    const response = await api.post('/auth/forgot-password', { email });
    const result = response as unknown as ApiResponse<void>;
    if (!result.success) {
      throw new Error(result.error || '发送失败');
    }
  },

  // 验证密码重置验证码
  async verifyResetCode(email: string, code: string): Promise<void> {
    const response = await api.post('/auth/verify-reset-code', { email, code });
    const result = response as unknown as ApiResponse<void>;
    if (!result.success) {
      throw new Error(result.error || '验证码无效');
    }
  },

  // 重置密码
  async resetPassword(data: ResetPasswordInput): Promise<void> {
    const response = await api.post('/auth/reset-password', data);
    const result = response as unknown as ApiResponse<void>;
    if (!result.success) {
      throw new Error(result.error || '重置密码失败');
    }
  },

  // 存储认证信息
  setAuth(data: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  },

  // 获取 token
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  // 获取用户信息
  getUser(): User | null {
    const userStr = localStorage.getItem(USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },

  // 检查是否已登录
  isAuthenticated(): boolean {
    return !!this.getToken();
  }
};
