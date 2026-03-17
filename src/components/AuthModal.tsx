import { useState, useEffect } from 'react';
import { X, Eye, EyeOff, User, Mail, Lock, Building, Phone, ArrowLeft, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { authService } from '@/services/auth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type AuthView = 'login' | 'register' | 'verify-email' | 'forgot-password' | 'reset-password';

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const { login, register } = useAuth();
  const [currentView, setCurrentView] = useState<AuthView>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // 倒计时
  const [countdown, setCountdown] = useState(0);

  // 登录表单
  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  });

  // 注册表单
  const [registerData, setRegisterData] = useState({
    username: '',
    email: '',
    password: '',
    company: '',
    phone: '',
    verificationCode: ''
  });

  // 忘记密码表单
  const [forgotPasswordData, setForgotPasswordData] = useState({
    email: ''
  });

  // 重置密码表单
  const [resetPasswordData, setResetPasswordData] = useState({
    email: '',
    code: '',
    newPassword: '',
    confirmPassword: ''
  });

  // 倒计时效果
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // 重置表单
  const resetForms = () => {
    setError('');
    setSuccess('');
    setLoginData({ email: '', password: '' });
    setRegisterData({ username: '', email: '', password: '', company: '', phone: '', verificationCode: '' });
    setForgotPasswordData({ email: '' });
    setResetPasswordData({ email: '', code: '', newPassword: '', confirmPassword: '' });
  };

  // 切换视图时重置
  const switchView = (view: AuthView) => {
    resetForms();
    setCurrentView(view);
  };

  // 发送验证码（注册）
  const handleSendVerificationCode = async () => {
    if (!registerData.email || !registerData.username) {
      setError('请先填写用户名和邮箱');
      return;
    }
    
    if (countdown > 0) return;

    setIsLoading(true);
    setError('');

    try {
      await authService.sendVerificationCode(registerData.email, registerData.username);
      setSuccess('验证码已发送，请检查邮箱');
      setCountdown(60); // 60秒倒计时
    } catch (err: any) {
      setError(err.message || '发送验证码失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 登录
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(loginData.email, loginData.password);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || '登录失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 注册（带验证码）
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await register({
        username: registerData.username,
        email: registerData.email,
        password: registerData.password,
        company: registerData.company || undefined,
        phone: registerData.phone || undefined,
        verificationCode: registerData.verificationCode
      });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || '注册失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 忘记密码 - 发送验证码
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      await authService.forgotPassword(forgotPasswordData.email);
      setSuccess('验证码已发送，请检查邮箱');
      // 切换到重置密码页面，并填充邮箱
      setResetPasswordData(prev => ({ ...prev, email: forgotPasswordData.email }));
      setTimeout(() => {
        setCurrentView('reset-password');
        setSuccess('');
      }, 1500);
    } catch (err: any) {
      setError(err.message || '发送失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 重置密码
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    if (resetPasswordData.newPassword !== resetPasswordData.confirmPassword) {
      setError('两次输入的密码不一致');
      setIsLoading(false);
      return;
    }

    try {
      await authService.resetPassword({
        email: resetPasswordData.email,
        code: resetPasswordData.code,
        newPassword: resetPasswordData.newPassword
      });
      setSuccess('密码重置成功，请使用新密码登录');
      setTimeout(() => {
        switchView('login');
      }, 1500);
    } catch (err: any) {
      setError(err.message || '重置密码失败');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
        {/* 关闭按钮 */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-gray-100 transition-colors z-10"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        {/* 头部 */}
        <div className="bg-gradient-to-r from-primary to-primary/80 px-6 py-8 text-center">
          <h2 className="text-2xl font-bold text-white mb-2">欢迎使用 Cullen6</h2>
          <p className="text-white/80 text-sm">智能安防配单平台</p>
        </div>

        {/* 内容 */}
        <div className="p-6">
          {/* 返回按钮 */}
          {currentView !== 'login' && (
            <button
              onClick={() => switchView('login')}
              className="flex items-center gap-1 text-sm text-gray-500 hover:text-primary mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              返回登录
            </button>
          )}

          {/* 标题 */}
          <h3 className="text-xl font-semibold text-center mb-6">
            {currentView === 'login' && '用户登录'}
            {currentView === 'register' && '用户注册'}
            {currentView === 'forgot-password' && '找回密码'}
            {currentView === 'reset-password' && '重置密码'}
          </h3>

          {/* 错误提示 */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* 成功提示 */}
          {success && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-600 text-sm flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              {success}
            </div>
          )}

          {/* 登录表单 */}
          {currentView === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="请输入邮箱"
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="login-password">密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="请输入密码"
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    className="pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => switchView('forgot-password')}
                  className="text-sm text-primary hover:underline"
                >
                  忘记密码？
                </button>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? '登录中...' : '登录'}
              </Button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => switchView('register')}
                  className="text-sm text-primary hover:underline"
                >
                  还没有账号？立即注册
                </button>
              </div>
            </form>
          )}

          {/* 注册表单 */}
          {currentView === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="register-username">用户名</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="register-username"
                    placeholder="请输入用户名（3-20位字母数字下划线）"
                    value={registerData.username}
                    onChange={(e) => setRegisterData({ ...registerData, username: e.target.value })}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-email">邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="register-email"
                    type="email"
                    placeholder="请输入邮箱"
                    value={registerData.email}
                    onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              {/* 验证码 */}
              <div className="space-y-2">
                <Label htmlFor="register-code">邮箱验证码</Label>
                <div className="flex gap-2">
                  <Input
                    id="register-code"
                    placeholder="请输入6位验证码"
                    value={registerData.verificationCode}
                    onChange={(e) => setRegisterData({ ...registerData, verificationCode: e.target.value })}
                    maxLength={6}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSendVerificationCode}
                    disabled={isLoading || countdown > 0}
                    className="whitespace-nowrap"
                  >
                    {countdown > 0 ? `${countdown}秒后重试` : '获取验证码'}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-password">密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="请输入密码（至少8位，含大小写字母和数字）"
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    className="pl-10 pr-10"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-company">公司（选填）</Label>
                <div className="relative">
                  <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="register-company"
                    placeholder="请输入公司名称"
                    value={registerData.company}
                    onChange={(e) => setRegisterData({ ...registerData, company: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="register-phone">电话（选填）</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="register-phone"
                    placeholder="请输入联系电话"
                    value={registerData.phone}
                    onChange={(e) => setRegisterData({ ...registerData, phone: e.target.value })}
                    className="pl-10"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? '注册中...' : '注册'}
              </Button>
            </form>
          )}

          {/* 忘记密码表单 */}
          {currentView === 'forgot-password' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-sm text-gray-600 text-center">
                请输入您的注册邮箱，我们将发送密码重置验证码
              </p>
              
              <div className="space-y-2">
                <Label htmlFor="forgot-email">邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="请输入注册邮箱"
                    value={forgotPasswordData.email}
                    onChange={(e) => setForgotPasswordData({ email: e.target.value })}
                    className="pl-10"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? '发送中...' : '发送验证码'}
              </Button>
            </form>
          )}

          {/* 重置密码表单 */}
          {currentView === 'reset-password' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email">邮箱</Label>
                <Input
                  id="reset-email"
                  type="email"
                  value={resetPasswordData.email}
                  disabled
                  className="bg-gray-50"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reset-code">验证码</Label>
                <Input
                  id="reset-code"
                  placeholder="请输入6位验证码"
                  value={resetPasswordData.code}
                  onChange={(e) => setResetPasswordData({ ...resetPasswordData, code: e.target.value })}
                  maxLength={6}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reset-password">新密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="请输入新密码（至少8位）"
                    value={resetPasswordData.newPassword}
                    onChange={(e) => setResetPasswordData({ ...resetPasswordData, newPassword: e.target.value })}
                    className="pl-10 pr-10"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reset-confirm">确认密码</Label>
                <Input
                  id="reset-confirm"
                  type="password"
                  placeholder="请再次输入新密码"
                  value={resetPasswordData.confirmPassword}
                  onChange={(e) => setResetPasswordData({ ...resetPasswordData, confirmPassword: e.target.value })}
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-primary hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? '重置中...' : '重置密码'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
