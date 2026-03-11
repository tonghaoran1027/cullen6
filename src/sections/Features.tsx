import { useEffect, useRef, useState } from 'react';
import { 
  Brain, 
  Shield, 
  Zap, 
  BarChart3, 
  Clock, 
  Headphones,
  ArrowRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Feature {
  icon: React.ElementType;
  title: string;
  description: string;
  color: string;
  bgColor: string;
}

const features: Feature[] = [
  {
    icon: Brain,
    title: 'AI智能匹配',
    description: '基于深度学习算法，精准分析订单需求与服务商能力，实现最优匹配，匹配成功率高达98.5%',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    icon: Shield,
    title: '安全支付保障',
    description: '采用银行级加密技术，资金第三方托管，交易全程可追溯，保障每一笔资金安全',
    color: 'text-green-600',
    bgColor: 'bg-green-100',
  },
  {
    icon: Zap,
    title: '秒级响应',
    description: '订单发布秒级触达，智能推送至最合适的服务商，平均响应时间小于30秒',
    color: 'text-accent',
    bgColor: 'bg-accent/10',
  },
  {
    icon: BarChart3,
    title: '数据可视化',
    description: '实时数据监控面板，订单状态、收益分析、效率统计一目了然，助力决策优化',
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
  },
  {
    icon: Clock,
    title: '7×24小时服务',
    description: '全天候在线支持，随时随地处理订单，智能客服即时响应，人工客服随时待命',
    color: 'text-blue-600',
    bgColor: 'bg-blue-100',
  },
  {
    icon: Headphones,
    title: '专属客服',
    description: 'VIP客户配备专属客服经理，一对一服务，快速解决各类问题，提升服务体验',
    color: 'text-pink-600',
    bgColor: 'bg-pink-100',
  },
];

export function Features() {
  const [visibleCards, setVisibleCards] = useState<Set<number>>(new Set());
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = cardRefs.current.indexOf(entry.target as HTMLDivElement);
          if (entry.isIntersecting && index !== -1) {
            setVisibleCards((prev) => new Set([...prev, index]));
          }
        });
      },
      { threshold: 0.2, rootMargin: '0px 0px -50px 0px' }
    );

    cardRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <section id="features" className="py-20 lg:py-32 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-secondary/20" />
      
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full mb-6">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">核心功能</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6">
            为什么选择我们的平台
          </h2>
          <p className="text-lg text-muted-foreground">
            融合前沿技术与丰富行业经验，打造全方位的智能配单解决方案，
            让订单管理更高效、更安全、更智能
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            const isVisible = visibleCards.has(index);
            
            return (
              <div
                key={index}
                ref={(el) => { cardRefs.current[index] = el; }}
                className={`group relative bg-white rounded-2xl p-6 lg:p-8 border border-border shadow-sm hover:shadow-xl transition-all duration-500 ${
                  isVisible
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-8'
                }`}
                style={{ transitionDelay: `${index * 100}ms` }}
              >
                {/* Icon */}
                <div className={`w-14 h-14 ${feature.bgColor} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className={`w-7 h-7 ${feature.color}`} />
                </div>

                {/* Content */}
                <h3 className="text-xl font-bold text-foreground mb-3 group-hover:text-primary transition-colors">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed mb-4">
                  {feature.description}
                </p>

                {/* Learn More Link */}
                <button className="inline-flex items-center gap-2 text-sm font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                  了解更多
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Hover Border Effect */}
                <div className="absolute inset-0 rounded-2xl border-2 border-primary/0 group-hover:border-primary/20 transition-colors pointer-events-none" />
              </div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div className="mt-16 text-center">
          <p className="text-muted-foreground mb-6">
            还有更多强大功能等待您探索
          </p>
          <Button size="lg" className="bg-primary hover:bg-primary/90 text-white font-semibold shadow-lg shadow-primary/25">
            查看全部功能
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    </section>
  );
}
