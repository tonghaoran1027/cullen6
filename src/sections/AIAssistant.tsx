import { useEffect, useRef, useState } from 'react';
import { 
  Bot, 
  Upload, 
  FileText, 
  CheckCircle, 
  AlertCircle,
  ChevronRight,
  Download,
  Copy
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Message {
  type: 'user' | 'ai';
  content: string;
  attachments?: { name: string; size: string }[];
}

const demoConversation: Message[] = [
  {
    type: 'user',
    content: '帮我为一个学校项目配置安防设备，需要覆盖教学楼、宿舍、食堂和校门',
    attachments: [{ name: '学校安防需求.docx', size: '2.3MB' }],
  },
  {
    type: 'ai',
    content: '收到您的需求！我已分析项目文件，这是一个中等规模的校园安防项目。让我为您匹配最优方案...',
  },
  {
    type: 'ai',
    content: '根据需求分析，建议配置以下产品（优先匹配海康威视，备选大华）：\n\n📍 教学楼（6层）：\n• 枪机 DS-2CD3T46WDV3-I3 × 24台\n• 半球 DS-2CD2346WDV3-I × 12台\n• 是否符合：✅ 400万像素，满足教室/走廊监控\n\n📍 宿舍区（3栋）：\n• 枪机 DS-2CD3T46WDV3-I3 × 18台\n• 门禁 DS-K1T671M × 6台\n• 是否符合：✅ 红外夜视，人脸识别门禁\n\n📍 食堂：\n• 半球 DS-2CD2346WDV3-I × 8台\n• 是否符合：✅ 广角覆盖，防油污设计\n\n📍 校门：\n• 球机 DS-2DC4223IW-D × 4台\n• 人脸识别 DS-K5671-ZU × 2台\n• 是否符合：✅ 23倍变焦，车牌/人脸抓拍',
  },
  {
    type: 'user',
    content: '预算控制在30万以内，NVR和存储怎么配置？',
  },
  {
    type: 'ai',
    content: '根据66路视频接入需求，推荐以下存储方案：\n\n🖥️ NVR配置：\n• DS-8632N-I8 × 3台（32路/台，共96路）\n• 是否符合：✅ 预留30%扩展空间\n\n💾 存储配置：\n• 8TB 监控硬盘 × 24块\n• 存储周期：30天（H.265编码）\n• 是否符合：✅ 总容量192TB，满足存储需求\n\n💰 预算汇总：\n• 前端设备：¥186,000\n• 存储设备：¥72,000\n• 线材辅材：¥25,000\n• 合计：¥283,000 ✅ 符合预算',
  },
];

export function AIAssistant() {
  const [isVisible, setIsVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const sectionRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (isVisible && currentStep < demoConversation.length) {
      const timer = setTimeout(() => {
        setCurrentStep(prev => prev + 1);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, currentStep]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentStep]);

  const outputFeatures = [
    { icon: CheckCircle, label: '产品清单', desc: '完整型号、数量、规格' },
    { icon: AlertCircle, label: '偏离分析', desc: '是否符合需求的标注' },
    { icon: FileText, label: '配置说明', desc: '部署位置、参数建议' },
  ];

  return (
    <section id="ai-assistant" ref={sectionRef} className="py-16 lg:py-24 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-background to-slate-50/50" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className={`text-center max-w-3xl mx-auto mb-12 transition-all duration-700 ${
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        }`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-full mb-5">
            <Bot className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-primary">AI配单助手</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-foreground mb-4">
            对话框式交互，简洁高效
          </h2>
          <p className="text-base text-muted-foreground">
            像聊天一样完成配单，上传标书或描述需求，AI自动分析并输出专业选型方案
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Left - Features */}
          <div className={`lg:col-span-2 space-y-6 transition-all duration-700 delay-200 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}>
            {/* Input Methods */}
            <div className="bg-white rounded-xl p-6 border border-border">
              <h3 className="font-semibold text-foreground mb-4">支持多种输入方式</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Upload className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium text-sm">上传文件</div>
                    <div className="text-xs text-muted-foreground">支持Word、PDF、Excel、图片</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                  <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center">
                    <FileText className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <div className="font-medium text-sm">文字描述</div>
                    <div className="text-xs text-muted-foreground">直接输入项目需求</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Output Features */}
            <div className="bg-white rounded-xl p-6 border border-border">
              <h3 className="font-semibold text-foreground mb-4">输出内容</h3>
              <div className="space-y-3">
                {outputFeatures.map((feature, index) => {
                  const Icon = feature.icon;
                  return (
                    <div key={index} className="flex items-start gap-3">
                      <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Icon className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="font-medium text-sm">{feature.label}</div>
                        <div className="text-xs text-muted-foreground">{feature.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CTA */}
            <Button className="w-full bg-primary hover:bg-primary/90 text-white font-semibold">
              立即体验AI配单
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>

          {/* Right - Chat Demo */}
          <div className={`lg:col-span-3 transition-all duration-700 delay-300 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}>
            <div className="bg-white rounded-2xl shadow-xl border border-border overflow-hidden">
              {/* Chat Header */}
              <div className="bg-gradient-to-r from-primary to-primary/90 px-5 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                      <Bot className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="text-white font-semibold">Cullen6 AI配单助手</div>
                      <div className="text-white/70 text-xs">支持海康/大华/安讯士等50+厂商</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors">
                      <Download className="w-4 h-4 text-white" />
                    </button>
                    <button className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors">
                      <Copy className="w-4 h-4 text-white" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Chat Messages */}
              <div className="p-5 space-y-4 max-h-[500px] overflow-y-auto bg-slate-50/50">
                {demoConversation.slice(0, currentStep + 1).map((msg, index) => (
                  <div
                    key={index}
                    className={`flex gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      msg.type === 'user' ? 'bg-secondary' : 'bg-primary'
                    }`}>
                      {msg.type === 'user' ? (
                        <span className="text-xs font-medium">用户</span>
                      ) : (
                        <Bot className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <div className={`max-w-[85%] ${
                      msg.type === 'user' 
                        ? 'bg-primary text-white rounded-2xl rounded-tr-sm' 
                        : 'bg-white border border-border rounded-2xl rounded-tl-sm shadow-sm'
                    }`}>
                      {/* Attachments */}
                      {msg.attachments && (
                        <div className="px-4 pt-3 pb-2">
                          {msg.attachments.map((att, i) => (
                            <div key={i} className="flex items-center gap-2 px-3 py-2 bg-white/10 rounded-lg">
                              <FileText className="w-4 h-4" />
                              <span className="text-sm">{att.name}</span>
                              <span className="text-xs opacity-70">({att.size})</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Content */}
                      <div className={`px-4 py-3 text-sm whitespace-pre-line ${msg.attachments ? 'pt-2' : ''}`}>
                        {msg.content}
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Typing Indicator */}
                {currentStep < demoConversation.length && (
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div className="px-4 py-3 bg-white border border-border rounded-2xl rounded-tl-sm shadow-sm">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <div className="p-4 border-t border-border bg-white">
                <div className="flex gap-2">
                  <button className="px-3 py-2.5 bg-secondary rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary/80 transition-colors flex items-center gap-1.5">
                    <Upload className="w-4 h-4" />
                    上传
                  </button>
                  <div className="flex-1 px-4 py-2.5 bg-secondary rounded-lg text-sm text-muted-foreground flex items-center">
                    输入项目需求...
                  </div>
                  <button className="px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
                    发送
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
