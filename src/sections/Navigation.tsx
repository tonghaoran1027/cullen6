import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AuthModal } from '@/components/AuthModal';
import { UserMenu } from '@/components/UserMenu';
import { useAuth } from '@/contexts/AuthContext';

export function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // 监听打开登录弹窗事件
  useEffect(() => {
    const handleOpenAuthModal = () => {
      setIsAuthModalOpen(true);
    };
    window.addEventListener('open-auth-modal', handleOpenAuthModal);
    return () => window.removeEventListener('open-auth-modal', handleOpenAuthModal);
  }, []);

  // 滚动监听
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: '首页', href: '#hero', path: '/' },
    { label: 'AI配单', href: '#ai-chat', path: '/chat' },
    { label: 'AI标书提取', href: '#tender-extract', path: '/tender-extract' },
    { label: '支持厂商', href: '#vendors', path: '/' },
    { label: '产品类目', href: '#categories', path: '/' },
    { label: '使用流程', href: '#how-it-works', path: '/' },
  ];

  const handleNavClick = (href: string, path: string) => {
    if (path === '/chat' || path === '/tender-extract') {
      // AI配单和AI标书提取需要先登录
      if (!isAuthenticated) {
        setIsAuthModalOpen(true);
        // 记录跳转意图，登录成功后自动跳转
        sessionStorage.setItem('redirectAfterLogin', path);
      } else {
        // 已登录，跳转到对应页面
        navigate(path);
      }
    } else if (location.pathname !== '/') {
      // 不在首页，先跳转到首页
      navigate('/');
      // 等待页面跳转后再滚动
      setTimeout(() => {
        const element = document.querySelector(href);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } else {
      // 在首页，直接滚动
      const element = document.querySelector(href);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
    setIsMobileMenuOpen(false);
  };

  const handleLoginSuccess = () => {
    // 检查是否需要跳转（从AI配单页面来的）
    const redirectPath = sessionStorage.getItem('redirectAfterLogin');
    if (redirectPath) {
      sessionStorage.removeItem('redirectAfterLogin');
      navigate(redirectPath);
    }
  };

  const handleLogout = () => {
    logout();
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-lg shadow-lg border-b border-border'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-18">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center shadow-lg shadow-primary/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className={`font-bold text-base leading-tight transition-colors ${
                isScrolled ? 'text-foreground' : 'text-foreground'
              }`}>
                Cullen6
              </span>
              <span className={`text-xs leading-tight transition-colors ${
                isScrolled ? 'text-primary' : 'text-primary'
              }`}>
                用功小子
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <button
                key={link.href}
                onClick={() => handleNavClick(link.href, link.path)}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors hover:bg-secondary ${
                  isScrolled ? 'text-foreground/80' : 'text-foreground/80'
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>

          {/* CTA Buttons */}
          <div className="hidden lg:flex items-center gap-3">
            {isAuthenticated && user ? (
              <UserMenu user={user} onLogout={handleLogout} />
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-medium text-sm"
                  onClick={() => setIsAuthModalOpen(true)}
                >
                  登录
                </Button>
                <Button
                  size="sm"
                  className="bg-primary hover:bg-primary/90 text-white font-medium text-sm shadow-lg shadow-primary/20"
                  onClick={() => setIsAuthModalOpen(true)}
                >
                  免费试用
                </Button>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-secondary transition-colors"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-border shadow-lg">
          <div className="px-4 py-4 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.href}
                onClick={() => handleNavClick(link.href, link.path)}
                className="block w-full text-left px-4 py-3 text-foreground/80 hover:text-primary hover:bg-secondary rounded-lg transition-colors text-sm"
              >
                {link.label}
              </button>
            ))}
            <div className="pt-3 border-t border-border space-y-2 mt-3">
              {isAuthenticated && user ? (
                <>
                  <div className="px-4 py-2 text-sm text-gray-600">
                    <p className="font-medium">{user.username}</p>
                    <p className="text-xs">{user.email}</p>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full justify-center text-sm"
                    onClick={handleLogout}
                  >
                    退出登录
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    className="w-full justify-center text-sm"
                    onClick={() => {
                      setIsAuthModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    登录
                  </Button>
                  <Button
                    className="w-full justify-center bg-primary hover:bg-primary/90 text-white text-sm"
                    onClick={() => {
                      setIsAuthModalOpen(true);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    免费试用
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 登录/注册弹窗 */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </nav>
  );
}
