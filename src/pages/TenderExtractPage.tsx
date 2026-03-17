import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TenderExtract } from '@/sections/TenderExtract';
import { Navigation } from '@/sections/Navigation';
import { useAuth } from '@/contexts/AuthContext';

export function TenderExtractPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    // 等待认证状态初始化完成
    if (!isLoading && !isAuthenticated) {
      // 自动弹出登录框
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('open-auth-modal'));
      }, 100);
    }
  }, [isLoading, isAuthenticated]);

  const handleLoginClick = () => {
    window.dispatchEvent(new CustomEvent('open-auth-modal'));
  };

  const handleBackHome = () => {
    navigate('/');
  };

  // 加载中显示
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
      {/* Navigation */}
      <Navigation />

      {/* Main Content */}
      <main className="pt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isAuthenticated ? (
          // 已登录 - 显示 AI 标书提取界面
          <div className="h-[calc(100vh-120px)]">
            <TenderExtract />
          </div>
        ) : (
          // 未登录 - 显示登录提示
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
              <FileText className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-3">
              需要登录才能使用 AI 标书提取
            </h1>
            <p className="text-muted-foreground mb-8 max-w-md">
              登录后即可体验智能标书提取功能，上传标书文件，自动分析文档结构，提取并翻译关键内容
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
