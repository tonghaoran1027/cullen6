import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AIChat } from '@/sections/AIChat';
import { Navigation } from '@/sections/Navigation';
import { authService } from '@/services/auth';

export function ChatPage() {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const auth = authService.isAuthenticated();
      setIsAuthenticated(auth);
      setIsLoading(false);
    };
    checkAuth();

    // 监听登录状态变化
    const handleAuthChange = () => {
      setIsAuthenticated(authService.isAuthenticated());
    };
    window.addEventListener('auth-state-changed', handleAuthChange);
    return () => window.removeEventListener('auth-state-changed', handleAuthChange);
  }, []);

  const handleLoginClick = () => {
    window.dispatchEvent(new CustomEvent('open-auth-modal'));
  };

  const handleBackHome = () => {
    navigate('/');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-slate-50/50 flex items-center justify-center">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-slate-50/50">
      {/* Navigation - 包含登录弹窗和返回首页按钮 */}
      <Navigation />

      {/* Main Content */}
      <main className="pt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isAuthenticated ? (
          // 已登录 - 显示 AI 配单界面
          <div className="h-[calc(100vh-120px)]">
            <AIChat standalone />
          </div>
        ) : (
          // 未登录 - 显示登录提示
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <Lock className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-3">
              需要登录才能使用 AI 配单
            </h1>
            <p className="text-muted-foreground mb-8 max-w-md">
              登录后即可体验智能 AI 配单助手，上传标书文件或描述项目需求，快速生成专业配单方案
            </p>
            <div className="flex gap-4">
              <Button size="lg" onClick={handleLoginClick}>
                立即登录
              </Button>
              <Button variant="outline" size="lg" onClick={handleBackHome}>
                返回首页
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
