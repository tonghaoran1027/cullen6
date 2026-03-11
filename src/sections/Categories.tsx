import { useEffect, useRef, useState } from 'react';
import { 
  Video, 
  HardDrive, 
  Monitor, 
  Lock, 
  Bell, 
  Cable, 
  Server,
  Wifi,
  Fingerprint,
  Eye,
  Layers,
  Cpu
} from 'lucide-react';

interface Category {
  icon: React.ElementType;
  name: string;
  description: string;
  subcategories: string[];
  count: string;
}

const categories: Category[] = [
  {
    icon: Video,
    name: '前端采集',
    description: '各类摄像机及采集设备',
    subcategories: ['枪机', '球机', '半球', '全景', '热成像', '防爆'],
    count: '2,000+',
  },
  {
    icon: HardDrive,
    name: '存储设备',
    description: 'NVR、DVR及存储方案',
    subcategories: ['NVR', 'DVR', 'IPSAN', 'NAS', '存储服务器'],
    count: '500+',
  },
  {
    icon: Monitor,
    name: '显控设备',
    description: '监视器、解码器、大屏',
    subcategories: ['监视器', '解码器', '拼接屏', 'LED屏', '操作台'],
    count: '300+',
  },
  {
    icon: Lock,
    name: '门禁考勤',
    description: '门禁控制器及识别设备',
    subcategories: ['门禁控制器', '读卡器', '电锁', '出门按钮', '考勤机'],
    count: '800+',
  },
  {
    icon: Eye,
    name: '视频监控',
    description: '智能分析、平台软件',
    subcategories: ['VMS平台', '智能分析', '人脸识别', '行为分析'],
    count: '200+',
  },
  {
    icon: Bell,
    name: '报警设备',
    description: '入侵报警、紧急报警',
    subcategories: ['红外探测器', '门磁', '烟感', '紧急按钮', '报警主机'],
    count: '400+',
  },
  {
    icon: Cable,
    name: '传输设备',
    description: '光端机、交换机、线缆',
    subcategories: ['光端机', '收发器', 'PoE交换机', '网线', '光纤'],
    count: '600+',
  },
  {
    icon: Server,
    name: '中心设备',
    description: '服务器、机柜、配套',
    subcategories: ['服务器', '机柜', 'UPS', 'PDU', 'KVM'],
    count: '350+',
  },
  {
    icon: Wifi,
    name: '无线设备',
    description: '无线网桥、AP、4G设备',
    subcategories: ['无线网桥', '4G摄像机', 'AP', '路由器'],
    count: '250+',
  },
  {
    icon: Fingerprint,
    name: '生物识别',
    description: '指纹、人脸、虹膜识别',
    subcategories: ['指纹仪', '人脸终端', '虹膜识别', '掌纹识别'],
    count: '180+',
  },
  {
    icon: Layers,
    name: '综合布线',
    description: '配线架、模块、面板',
    subcategories: ['配线架', '信息面板', '模块', '跳线', '理线架'],
    count: '500+',
  },
  {
    icon: Cpu,
    name: '智能设备',
    description: 'AI摄像机、边缘计算',
    subcategories: ['AI摄像机', '边缘盒子', '智能网关', '物联网设备'],
    count: '150+',
  },
];

export function Categories() {
  const [isVisible, setIsVisible] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const toggleCategory = (name: string) => {
    setSelectedCategories(prev => 
      prev.includes(name) 
        ? prev.filter(c => c !== name)
        : [...prev, name]
    );
  };

  return (
    <section id="categories" ref={sectionRef} className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/50 to-background" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className={`text-center max-w-3xl mx-auto mb-10 transition-all duration-700 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-accent/10 rounded-full mb-5">
            <Layers className="w-4 h-4 text-accent" />
            <span className="text-xs font-medium text-accent">产品类目</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-4">
            12大产品类目，精准匹配
          </h2>
          <p className="text-base text-muted-foreground">
            支持单选或多选产品类目，AI根据您的需求智能推荐最合适的产品组合
          </p>
        </div>

        {/* Selection Mode Toggle */}
        <div className={`flex justify-center mb-8 transition-all duration-700 delay-100 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex bg-secondary rounded-lg p-1">
            <button className="px-4 py-2 bg-white text-sm font-medium text-foreground rounded-md shadow-sm">
              单选模式
            </button>
            <button className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              多选模式
            </button>
          </div>
        </div>

        {/* Categories Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {categories.map((category, index) => {
            const Icon = category.icon;
            const isSelected = selectedCategories.includes(category.name);
            
            return (
              <div
                key={category.name}
                onClick={() => toggleCategory(category.name)}
                className={`group cursor-pointer bg-white rounded-xl p-5 border transition-all duration-300 ${
                  isSelected 
                    ? 'border-primary ring-2 ring-primary/20 shadow-lg' 
                    : 'border-border hover:border-primary/30 hover:shadow-md'
                } ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ transitionDelay: `${(index % 4) * 50 + 200}ms` }}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
                    isSelected ? 'bg-primary' : 'bg-secondary group-hover:bg-primary/10'
                  }`}>
                    <Icon className={`w-5 h-5 transition-colors ${
                      isSelected ? 'text-white' : 'text-muted-foreground group-hover:text-primary'
                    }`} />
                  </div>
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    isSelected 
                      ? 'bg-primary border-primary' 
                      : 'border-border group-hover:border-primary/50'
                  }`}>
                    {isSelected && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                </div>

                {/* Content */}
                <h3 className="font-semibold text-foreground mb-1">{category.name}</h3>
                <p className="text-xs text-muted-foreground mb-3">{category.description}</p>

                {/* Subcategories */}
                <div className="flex flex-wrap gap-1 mb-3">
                  {category.subcategories.slice(0, 3).map((sub) => (
                    <span key={sub} className="px-1.5 py-0.5 bg-secondary rounded text-[10px] text-muted-foreground">
                      {sub}
                    </span>
                  ))}
                  {category.subcategories.length > 3 && (
                    <span className="px-1.5 py-0.5 bg-secondary rounded text-[10px] text-muted-foreground">
                      +{category.subcategories.length - 3}
                    </span>
                  )}
                </div>

                {/* Count */}
                <div className="pt-3 border-t border-border flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">产品型号</span>
                  <span className="text-sm font-semibold text-primary">{category.count}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Summary */}
        {selectedCategories.length > 0 && (
          <div className="mt-8 p-4 bg-primary/5 rounded-xl border border-primary/20">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm text-muted-foreground">已选择 </span>
                <span className="text-sm font-semibold text-primary">{selectedCategories.length}</span>
                <span className="text-sm text-muted-foreground"> 个类目：</span>
                <span className="text-sm font-medium text-foreground">{selectedCategories.join('、')}</span>
              </div>
              <button className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors">
                开始配单
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
