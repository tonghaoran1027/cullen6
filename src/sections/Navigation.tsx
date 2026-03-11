import { useState, useEffect } from 'react';
import { Menu, X, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Navigation() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: '首页', href: '#hero' },
    { label: 'AI配单', href: '#ai-chat' },
    { label: '支持厂商', href: '#vendors' },
    { label: '产品类目', href: '#categories' },
    { label: '使用流程', href: '#how-it-works' },
  ];

  const scrollToSection = (href: string) => {
    const element = document.querySelector(href);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsMobileMenuOpen(false);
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
                onClick={() => scrollToSection(link.href)}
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
            <Button variant="ghost" size="sm" className="font-medium text-sm">
              登录
            </Button>
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-medium text-sm shadow-lg shadow-primary/20">
              免费试用
            </Button>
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
                onClick={() => scrollToSection(link.href)}
                className="block w-full text-left px-4 py-3 text-foreground/80 hover:text-primary hover:bg-secondary rounded-lg transition-colors text-sm"
              >
                {link.label}
              </button>
            ))}
            <div className="pt-3 border-t border-border space-y-2 mt-3">
              <Button variant="outline" className="w-full justify-center text-sm">
                登录
              </Button>
              <Button className="w-full justify-center bg-primary hover:bg-primary/90 text-white text-sm">
                免费试用
              </Button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
