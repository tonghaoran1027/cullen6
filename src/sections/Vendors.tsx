import { useEffect, useRef, useState } from 'react';
import { Building2, Check, Star } from 'lucide-react';

interface Vendor {
  name: string;
  category: string;
  products: string[];
  featured?: boolean;
}

const vendors: Vendor[] = [
  {
    name: '海康威视',
    category: '国内龙头',
    products: ['摄像机', 'NVR', '解码器', '存储', '平台软件'],
    featured: true,
  },
  {
    name: '大华股份',
    category: '国内龙头',
    products: ['摄像机', 'NVR', '显控设备', '门禁', '报警'],
    featured: true,
  },
  {
    name: '安讯士',
    category: '国际品牌',
    products: ['网络摄像机', '视频分析', '周界防范'],
    featured: true,
  },
  {
    name: '宇视科技',
    category: '国内一线',
    products: ['摄像机', 'NVR', '存储', '平台'],
  },
  {
    name: '天地伟业',
    category: '国内一线',
    products: ['摄像机', 'NVR', '智能分析'],
  },
  {
    name: '科达',
    category: '国内一线',
    products: ['摄像机', '视频会议', '显控'],
  },
  {
    name: '英飞拓',
    category: '国内品牌',
    products: ['摄像机', '光端机', '传输'],
  },
  {
    name: '博世',
    category: '国际品牌',
    products: ['摄像机', '报警', '门禁'],
  },
  {
    name: '霍尼韦尔',
    category: '国际品牌',
    products: ['摄像机', '门禁', '报警'],
  },
  {
    name: '松下',
    category: '国际品牌',
    products: ['摄像机', '存储'],
  },
  {
    name: '三星',
    category: '国际品牌',
    products: ['摄像机', '显控'],
  },
  {
    name: '华为',
    category: '国内一线',
    products: ['摄像机', '存储', '云平台'],
  },
];

export function Vendors() {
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

  const categories = [...new Set(vendors.map(v => v.category))];

  return (
    <section id="vendors" ref={sectionRef} className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background to-slate-50/50" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className={`text-center max-w-3xl mx-auto mb-12 transition-all duration-700 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-full mb-5">
            <Building2 className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-primary">支持厂商</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-4">
            覆盖安防市场主流品牌
          </h2>
          <p className="text-base text-muted-foreground">
            支持海康威视、大华、安讯士等国内外一线品牌，可按需选择单厂商或多厂商混合配单
          </p>
        </div>

        {/* Category Tabs */}
        <div className={`flex flex-wrap justify-center gap-2 mb-8 transition-all duration-700 delay-100 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <button className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg">
            全部厂商
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              className="px-4 py-2 bg-white border border-border text-sm font-medium text-muted-foreground rounded-lg hover:bg-secondary transition-colors"
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Vendors Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {vendors.map((vendor, index) => (
            <div
              key={vendor.name}
              className={`group bg-white rounded-xl p-5 border border-border hover:border-primary/30 hover:shadow-lg transition-all duration-300 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              } ${vendor.featured ? 'ring-1 ring-primary/20' : ''}`}
              style={{ transitionDelay: `${(index % 4) * 50 + 200}ms` }}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                    {vendor.name}
                  </h3>
                  <span className="text-xs text-muted-foreground">{vendor.category}</span>
                </div>
                {vendor.featured && (
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-primary/10 rounded text-xs">
                    <Star className="w-3 h-3 text-primary fill-primary" />
                    <span className="text-primary font-medium">推荐</span>
                  </div>
                )}
              </div>

              {/* Products */}
              <div className="flex flex-wrap gap-1.5">
                {vendor.products.map((product) => (
                  <span
                    key={product}
                    className="px-2 py-1 bg-secondary rounded text-xs text-muted-foreground"
                  >
                    {product}
                  </span>
                ))}
              </div>

              {/* Select Indicator */}
              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">点击选择</span>
                <div className="w-5 h-5 rounded border-2 border-border group-hover:border-primary flex items-center justify-center transition-colors">
                  <Check className="w-3 h-3 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Stats */}
        <div className={`mt-12 grid grid-cols-3 gap-6 max-w-2xl mx-auto transition-all duration-700 delay-500 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">50+</div>
            <div className="text-sm text-muted-foreground">支持厂商</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">12</div>
            <div className="text-sm text-muted-foreground">产品大类</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">10万+</div>
            <div className="text-sm text-muted-foreground">产品型号</div>
          </div>
        </div>
      </div>
    </section>
  );
}
