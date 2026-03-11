import { useEffect, useRef, useState } from 'react';
import { Star, Quote, Building2 } from 'lucide-react';

interface Testimonial {
  name: string;
  role: string;
  company: string;
  content: string;
  rating: number;
  project: string;
}

const testimonials: Testimonial[] = [
  {
    name: '张工',
    role: '技术总监',
    company: '某安防集成商',
    content: '以前配一个单子要翻遍各厂商的报价手册，现在用Cullen6，上传标书几分钟就出方案了。海康大华的产品匹配很准，偏离分析也很专业。',
    rating: 5,
    project: '智慧园区项目',
  },
  {
    name: '李经理',
    role: '采购经理',
    company: '某工程公司',
    content: '我们主要做大华和海康的产品，这个平台可以同时选多个品牌对比，输出Excel直接就能报给客户，效率提升太多了。',
    rating: 5,
    project: '学校安防改造',
  },
  {
    name: '王总',
    role: '项目经理',
    company: '某弱电公司',
    content: 'AI对话配单功能很实用，就像有个专业的售前工程师在帮你做方案。数量匹配也很准确，基本不用二次调整。',
    rating: 5,
    project: '医院监控项目',
  },
  {
    name: '陈工',
    role: '方案工程师',
    company: '某科技公司',
    content: '支持安讯士、博世这些国际品牌是个亮点，做外资项目的时候很方便。产品库更新也很及时，新款型号都能查到。',
    rating: 5,
    project: '外企园区项目',
  },
];

export function Testimonials() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section id="testimonials" ref={sectionRef} className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background to-slate-50/50" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className={`text-center max-w-3xl mx-auto mb-12 transition-all duration-700 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-full mb-5">
            <Quote className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-primary">用户评价</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-4">
            安防行业专业人士的选择
          </h2>
          <p className="text-base text-muted-foreground">
            来自集成商、工程公司、弱电公司的真实反馈
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className={`bg-white rounded-xl p-6 border border-border hover:shadow-lg transition-all duration-300 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
              style={{ transitionDelay: `${index * 100}ms` }}
            >
              {/* Rating */}
              <div className="flex gap-1 mb-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < testimonial.rating
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-muted-foreground'
                    }`}
                  />
                ))}
              </div>

              {/* Quote */}
              <div className="relative mb-5">
                <Quote className="absolute -top-1 -left-1 w-6 h-6 text-primary/10" />
                <p className="text-foreground leading-relaxed text-sm relative z-10 pl-4">
                  {testimonial.content}
                </p>
              </div>

              {/* Project Tag */}
              <div className="mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 rounded text-xs text-primary">
                  <Building2 className="w-3 h-3" />
                  {testimonial.project}
                </span>
              </div>

              {/* Author */}
              <div className="flex items-center gap-3 pt-4 border-t border-border">
                <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/70 rounded-full flex items-center justify-center text-white text-sm font-bold">
                  {testimonial.name.charAt(0)}
                </div>
                <div>
                  <div className="font-semibold text-foreground text-sm">
                    {testimonial.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {testimonial.role} · {testimonial.company}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Stats */}
        <div className={`mt-12 grid grid-cols-4 gap-4 max-w-3xl mx-auto transition-all duration-700 delay-500 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="text-center p-4 bg-white rounded-xl border border-border">
            <div className="text-2xl font-bold text-primary">2000+</div>
            <div className="text-xs text-muted-foreground">活跃用户</div>
          </div>
          <div className="text-center p-4 bg-white rounded-xl border border-border">
            <div className="text-2xl font-bold text-primary">5万+</div>
            <div className="text-xs text-muted-foreground">配单方案</div>
          </div>
          <div className="text-center p-4 bg-white rounded-xl border border-border">
            <div className="text-2xl font-bold text-primary">98%</div>
            <div className="text-xs text-muted-foreground">满意度</div>
          </div>
          <div className="text-center p-4 bg-white rounded-xl border border-border">
            <div className="text-2xl font-bold text-primary">50+</div>
            <div className="text-xs text-muted-foreground">合作厂商</div>
          </div>
        </div>
      </div>
    </section>
  );
}
