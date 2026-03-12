import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Upload, MessageSquare, FileCheck, Sparkles, Shield, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Hero() {
  const navigate = useNavigate();
  const [currentMessage, setCurrentMessage] = useState(0);
  const messages = [
    { type: 'user', text: '我需要为一个园区项目配置监控设备，预算50万' },
    { type: 'ai', text: '好的，我来为您分析需求。请问需要覆盖哪些区域？（入口/停车场/办公楼/周界）' },
    { type: 'user', text: '入口2个、停车场4个、办公楼8个、周界6个点位' },
    { type: 'ai', text: '收到！正在为您匹配最优方案，支持海康/大华/安讯士...' },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMessage((prev) => (prev + 1) % messages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const features = [
    { icon: Upload, text: '上传标书/需求' },
    { icon: MessageSquare, text: 'AI对话配单' },
    { icon: FileCheck, text: '智能选型输出' },
  ];

  return (
    <section id="hero" className="relative min-h-screen flex items-center pt-20 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-white to-blue-50/50" />
      
      {/* Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(59,130,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.03)_1px,transparent_1px)] bg-[size:64px_64px]" />
      
      {/* Decorative Elements */}
      <div className="absolute top-32 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-accent/5 rounded-full blur-3xl" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left Content */}
          <div className="space-y-8">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-full border border-primary/20">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-medium text-primary">
                安防行业专业AI配单工具
              </span>
            </div>

            {/* Title */}
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-5xl font-bold leading-tight text-foreground">
                <span className="text-primary">AI智能配单</span>
                <br />
                让安防选型更简单
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground max-w-lg leading-relaxed">
                上传项目标书或需求清单，AI助手智能匹配海康、大华、安讯士等主流厂商产品，
                快速输出专业选型方案
              </p>
            </div>

            {/* Features */}
            <div className="flex flex-wrap gap-3">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={index}
                    className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg shadow-sm border border-border"
                  >
                    <Icon className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-foreground">{feature.text}</span>
                  </div>
                );
              })}
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-white font-semibold shadow-xl shadow-primary/20 group"
                onClick={() => navigate('/chat')}
              >
                立即体验AI配单
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold border-2"
                onClick={() => navigate('/chat')}
              >
                查看演示案例
              </Button>
            </div>

            {/* Trust Badges */}
            <div className="flex items-center gap-6 pt-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">数据安全加密</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-accent" />
                <span className="text-sm text-muted-foreground">秒级响应</span>
              </div>
            </div>
          </div>

          {/* Right Content - AI Chat Demo */}
          <div className="relative">
            <div className="bg-white rounded-2xl shadow-2xl border border-border overflow-hidden">
              {/* Chat Header */}
              <div className="bg-gradient-to-r from-primary to-primary/90 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-white font-semibold">Cullen6 AI配单助手</div>
                    <div className="text-white/70 text-xs">在线 · 支持多厂商产品匹配</div>
                  </div>
                </div>
              </div>
              
              {/* Chat Messages */}
              <div className="p-5 space-y-4 min-h-[280px] bg-slate-50/50">
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`flex gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''} ${
                      index <= currentMessage ? 'opacity-100' : 'opacity-30'
                    } transition-opacity duration-500`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      msg.type === 'user' ? 'bg-secondary' : 'bg-primary'
                    }`}>
                      {msg.type === 'user' ? (
                        <span className="text-xs font-medium">用户</span>
                      ) : (
                        <Sparkles className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                      msg.type === 'user' 
                        ? 'bg-primary text-white rounded-tr-sm' 
                        : 'bg-white border border-border rounded-tl-sm shadow-sm'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
                
                {/* Typing Indicator */}
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div className="px-4 py-3 bg-white border border-border rounded-2xl rounded-tl-sm shadow-sm">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Chat Input */}
              <div className="p-4 border-t border-border bg-white">
                <div className="flex gap-2">
                  <button className="px-3 py-2 bg-secondary rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary/80 transition-colors">
                    + 上传文件
                  </button>
                  <div className="flex-1 px-4 py-2 bg-secondary rounded-lg text-sm text-muted-foreground">
                    输入项目需求或上传标书...
                  </div>
                  <button className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium">
                    发送
                  </button>
                </div>
              </div>
            </div>

            {/* Floating Stats */}
            <div className="absolute -bottom-4 -left-4 bg-white rounded-xl shadow-lg p-3 border border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <FileCheck className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">方案生成完成</div>
                  <div className="text-xs text-muted-foreground">匹配 23 款产品</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
