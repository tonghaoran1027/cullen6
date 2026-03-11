import { Shield, Mail, Phone, MapPin } from 'lucide-react';

const footerLinks = {
  product: {
    title: '产品功能',
    links: [
      { label: 'AI配单助手', href: '#' },
      { label: '厂商库', href: '#' },
      { label: '产品类目', href: '#' },
      { label: '方案导出', href: '#' },
      { label: 'API接口', href: '#' },
    ],
  },
  support: {
    title: '帮助支持',
    links: [
      { label: '使用指南', href: '#' },
      { label: '常见问题', href: '#' },
      { label: '厂商接入', href: '#' },
      { label: '意见反馈', href: '#' },
    ],
  },
  company: {
    title: '关于我们',
    links: [
      { label: '公司介绍', href: '#' },
      { label: '联系我们', href: '#' },
      { label: '加入我们', href: '#' },
      { label: '合作伙伴', href: '#' },
    ],
  },
};

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] bg-[size:40px_40px]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="py-12 lg:py-16">
          <div className="grid lg:grid-cols-5 gap-10">
            {/* Brand Column */}
            <div className="lg:col-span-2">
              {/* Logo */}
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-9 h-9 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-base text-white leading-tight">
                    Cullen6
                  </span>
                  <span className="text-xs text-primary leading-tight">
                    用功小子
                  </span>
                </div>
              </div>

              <p className="text-slate-400 text-sm mb-6 leading-relaxed max-w-sm">
                专注安防行业的AI智能配单平台，支持海康威视、大华、安讯士等主流品牌，
                让产品选型更简单、更高效。
              </p>

              {/* Contact Info */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="w-4 h-4 text-primary" />
                  <span>400-888-6666</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Mail className="w-4 h-4 text-primary" />
                  <span>support@cullen6.com</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <MapPin className="w-4 h-4 text-primary" />
                  <span>北京市海淀区中关村科技园</span>
                </div>
              </div>
            </div>

            {/* Links Columns */}
            {Object.values(footerLinks).map((section, index) => (
              <div key={index}>
                <h3 className="text-white font-semibold mb-4 text-sm">{section.title}</h3>
                <ul className="space-y-2.5">
                  {section.links.map((link, linkIndex) => (
                    <li key={linkIndex}>
                      <a
                        href={link.href}
                        className="text-sm text-slate-400 hover:text-primary transition-colors"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="py-5 border-t border-slate-800">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              © 2024 Cullen6 用功小子. 保留所有权利.
            </p>
            <div className="flex items-center gap-6">
              <a href="#" className="text-xs text-slate-500 hover:text-primary transition-colors">
                服务协议
              </a>
              <a href="#" className="text-xs text-slate-500 hover:text-primary transition-colors">
                隐私政策
              </a>
              <a href="#" className="text-xs text-slate-500 hover:text-primary transition-colors">
                京ICP备XXXXXXXX号
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
