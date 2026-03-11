import { useEffect, useRef, useState } from 'react';
import { Upload, MessageSquare, Settings, FileOutput, ArrowRight } from 'lucide-react';

const steps = [
  {
    icon: Upload,
    number: '01',
    title: '上传需求',
    description: '上传项目标书、规格清单或文字描述您的需求',
    details: ['支持Word/PDF/Excel/图片', '自动识别提取关键信息', '支持多文件批量上传'],
  },
  {
    icon: MessageSquare,
    number: '02',
    title: 'AI对话配单',
    description: '与AI助手对话，确认项目细节和选型偏好',
    details: ['智能追问补充信息', '推荐最优厂商组合', '实时调整配置方案'],
  },
  {
    icon: Settings,
    number: '03',
    title: '选择厂商/类目',
    description: '按需求选择目标厂商和产品类目',
    details: ['单选/多选厂商品牌', '按类目筛选产品', '设置预算范围'],
  },
  {
    icon: FileOutput,
    number: '04',
    title: '获取配单方案',
    description: 'AI生成完整的产品选型配单方案',
    details: ['产品清单+偏离分析', '数量自动匹配', '一键导出Excel'],
  },
];

export function HowItWorks() {
  const [isVisible, setIsVisible] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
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
    <section id="how-it-works" ref={sectionRef} className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/50 to-background" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className={`text-center max-w-3xl mx-auto mb-12 transition-all duration-700 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-accent/10 rounded-full mb-5">
            <Settings className="w-4 h-4 text-accent" />
            <span className="text-xs font-medium text-accent">使用流程</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-4">
            四步完成专业配单
          </h2>
          <p className="text-base text-muted-foreground">
            简洁高效的交互流程，让安防产品选型变得简单
          </p>
        </div>

        {/* Steps */}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
          {/* Left - Step List */}
          <div className="space-y-4">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = activeStep === index;
              
              return (
                <div
                  key={index}
                  onClick={() => setActiveStep(index)}
                  className={`cursor-pointer group p-5 rounded-xl border transition-all duration-300 ${
                    isActive
                      ? 'bg-white border-primary shadow-lg'
                      : 'bg-white/50 border-border hover:bg-white hover:border-primary/30'
                  } ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                  style={{ transitionDelay: `${index * 100}ms` }}
                >
                  <div className="flex items-start gap-4">
                    {/* Number & Icon */}
                    <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                      isActive ? 'bg-primary' : 'bg-secondary group-hover:bg-primary/10'
                    }`}>
                      <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-muted-foreground group-hover:text-primary'}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <span className={`text-xs font-bold ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>
                          步骤 {step.number}
                        </span>
                      </div>
                      <h3 className={`text-lg font-semibold mb-1 ${isActive ? 'text-foreground' : 'text-foreground/80'}`}>
                        {step.title}
                      </h3>
                      <p className={`text-sm ${isActive ? 'text-muted-foreground' : 'text-muted-foreground/70'}`}>
                        {step.description}
                      </p>
                    </div>

                    {/* Arrow */}
                    <ArrowRight className={`w-5 h-5 flex-shrink-0 transition-all ${
                      isActive ? 'text-primary translate-x-1' : 'text-muted-foreground/30'
                    }`} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right - Active Step Detail */}
          <div className={`lg:sticky lg:top-32 transition-all duration-700 delay-300 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}>
            <div className="bg-white rounded-2xl p-6 lg:p-8 shadow-xl border border-border">
              {/* Header */}
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                  {(() => {
                    const Icon = steps[activeStep].icon;
                    return <Icon className="w-7 h-7 text-white" />;
                  })()}
                </div>
                <div>
                  <div className="text-sm text-primary font-semibold mb-1">
                    步骤 {steps[activeStep].number}
                  </div>
                  <h3 className="text-xl font-bold text-foreground">
                    {steps[activeStep].title}
                  </h3>
                </div>
              </div>

              {/* Description */}
              <p className="text-muted-foreground mb-6">
                {steps[activeStep].description}
              </p>

              {/* Details List */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-foreground uppercase tracking-wider">
                  功能特点
                </h4>
                {steps[activeStep].details.map((detail, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg"
                  >
                    <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{idx + 1}</span>
                    </div>
                    <span className="text-foreground text-sm">{detail}</span>
                  </div>
                ))}
              </div>

              {/* Progress */}
              <div className="mt-8">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">完成进度</span>
                  <span className="font-semibold text-primary">{((activeStep + 1) / steps.length) * 100}%</span>
                </div>
                <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500"
                    style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
