import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { authService, type User } from '@/services/auth';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    username: string;
    email: string;
    password: string;
    company?: string;
    phone?: string;
    verificationCode?: string;
  }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 初始化：从 localStorage 恢复登录状态
  useEffect(() => {
    const initAuth = async () => {
      try {
        // 先检查是否有 token
        if (authService.isAuthenticated()) {
          // 尝试获取当前用户信息
          const currentUser = await authService.getCurrentUser();
          if (currentUser) {
            setUser(currentUser);
          } else {
            // Token 无效，清除登录状态
            authService.logout();
          }
        }
      } catch (error) {
        console.error('初始化认证状态失败:', error);
        authService.logout();
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  // 监听存储变化（多标签页同步）
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'cullen6_token') {
        if (e.newValue) {
          // 其他标签页登录了，刷新用户信息
          refreshUser();
        } else {
          // 其他标签页登出了
          setUser(null);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // 登录
  const login = useCallback(async (email: string, password: string) => {
    const response = await authService.login({ email, password });
    setUser(response.user);
    // 触发事件通知其他组件
    window.dispatchEvent(new CustomEvent('auth-state-changed'));
  }, []);

  // 注册
  const register = useCallback(async (data: {
    username: string;
    email: string;
    password: string;
    company?: string;
    phone?: string;
    verificationCode?: string;
  }) => {
    const response = await authService.register(data);
    setUser(response.user);
    window.dispatchEvent(new CustomEvent('auth-state-changed'));
  }, []);

  // 登出
  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
    window.dispatchEvent(new CustomEvent('auth-state-changed'));
  }, []);

  // 刷新用户信息
  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('刷新用户信息失败:', error);
      setUser(null);
    }
  }, []);

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
