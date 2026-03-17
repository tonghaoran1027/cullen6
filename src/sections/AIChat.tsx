import { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Send, 
  Upload, 
  FileText, 
  X, 
  Bot, 
  User, 
  Loader2,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { chatApi, uploadApi, openclawApi } from '@/services/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{ name: string; size: number; parsed?: any }>;
  quotation?: any;
  timestamp: Date;
}

interface UploadedFile {
  file: File;
  id: string;
  parsed?: any;
}

interface AIChatProps {
  standalone?: boolean;
}

// 子组件：聊天头部
function ChatHeader({ 
  onGenerateQuotation, 
  showGenerateButton 
}: { 
  onGenerateQuotation: () => void;
  showGenerateButton: boolean;
}) {
  return (
    <div className="bg-gradient-to-r from-primary to-primary/90 px-5 py-4 flex items-center justify-between flex-shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-white font-semibold">Cullen6 AI配单助手</div>
          <div className="text-white/70 text-xs">支持海康/大华/安讯士等50+厂商</div>
        </div>
      </div>
      {showGenerateButton && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onGenerateQuotation}
          className="text-white hover:bg-white/20"
        >
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          生成配单
        </Button>
      )}
    </div>
  );
}

// 子组件：消息项
function MessageItem({ message }: { message: Message }) {
  return (
    <div className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
        message.role === 'user' ? 'bg-secondary' : 'bg-primary'
      }`}>
        {message.role === 'user' ? (
          <User className="w-4 h-4 text-foreground" />
        ) : (
          <Bot className="w-4 h-4 text-white" />
        )}
      </div>
      <div className={`max-w-[80%] space-y-2`}>
        <div className={`px-4 py-3 rounded-2xl text-sm whitespace-pre-line ${
          message.role === 'user'
            ? 'bg-primary text-white rounded-tr-sm'
            : 'bg-white border border-border rounded-tl-sm shadow-sm'
        }`}>
          {message.content}
        </div>

        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {message.attachments.map((att, idx) => (
              <div key={idx} className="flex items-center gap-2 px-3 py-2 bg-secondary rounded-lg text-xs">
                <FileText className="w-4 h-4 text-primary" />
                <span className="truncate max-w-[150px]">{att.name}</span>
                {att.parsed && <CheckCircle className="w-3 h-3 text-green-500" />}
              </div>
            ))}
          </div>
        )}

        {message.quotation && (
          <div className="p-3 bg-primary/5 rounded-xl border border-primary/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-primary">配单方案已生成</span>
              <span className="text-lg font-bold text-primary">
                ¥{message.quotation.totalPrice?.toLocaleString()}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mb-3">
              共 {message.quotation.products?.length} 项产品
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// 子组件：加载指示器
function LoadingIndicator() {
  return (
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
  );
}

// 子组件：配单侧边栏
function QuotationSidebar({ showQuotation }: { showQuotation: any }) {
  if (!showQuotation) {
    return (
      <div className="bg-white rounded-2xl shadow-xl border border-border p-6 text-center">
        <FileSpreadsheet className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground mb-2">配单方案</h3>
        <p className="text-sm text-muted-foreground">与AI助手对话后，配单方案将在这里显示</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-border overflow-hidden">
      <div className="bg-gradient-to-r from-accent to-accent/90 px-5 py-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-white" />
          <span className="text-white font-semibold">配单方案</span>
        </div>
      </div>

      <div className="p-4 max-h-[500px] overflow-y-auto">
        <div className="mb-4 p-3 bg-secondary/50 rounded-xl">
          <div className="text-sm text-muted-foreground mb-1">总价</div>
          <div className="text-2xl font-bold text-primary">
            ¥{showQuotation.totalPrice?.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            共 {showQuotation.products?.length} 项产品
          </div>
        </div>

        <div className="space-y-3">
          {showQuotation.products?.map((product: any, index: number) => (
            <div key={index} className="p-3 border border-border rounded-xl hover:border-primary/30 transition-colors">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="text-sm font-semibold text-foreground">{product.model}</div>
                  <div className="text-xs text-muted-foreground">{product.brand} · {product.category}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">¥{product.totalPrice?.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">×{product.quantity}</div>
                </div>
              </div>
              <div className="text-xs text-muted-foreground mb-2">{product.specs}</div>
              <div className="flex items-center gap-2">
                {product.deviation === '符合' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs">
                    <CheckCircle className="w-3 h-3" /> 符合
                  </span>
                ) : product.deviation === '部分符合' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded text-xs">
                    <AlertCircle className="w-3 h-3" /> 部分符合
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs">
                    <AlertCircle className="w-3 h-3" /> 不符合
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AIChat({ standalone = false }: AIChatProps) {
  // 状态定义
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: '您好！我是Cullen6 AI配单助手。请告诉我您的项目需求，或上传标书文件，我来帮您完成安防产品的选型配单。\n\n您可以这样开始：\n• "我需要为一个学校项目配置监控设备"\n• "上传标书文件"\n• "帮我配一个园区安防方案，预算50万"',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showQuotation, setShowQuotation] = useState<any>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 自动滚动
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 发送消息
  const handleSend = useCallback(async () => {
    if (!input.trim() && uploadedFiles.length === 0) return;

    const userContent = input.trim();
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: userContent || `上传了 ${uploadedFiles.length} 个文件`,
      attachments: uploadedFiles.length > 0 ? uploadedFiles.map(f => ({
        name: f.file.name,
        size: f.file.size,
        parsed: f.parsed,
      })) : undefined,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setUploadedFiles([]);
    setIsLoading(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const res = await openclawApi.sendMessage(userContent, conversationId || undefined, history);

      if (res.success && res.data) {
        if (res.data.sessionId) setConversationId(res.data.sessionId);
        const aiMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: res.data.message,
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'assistant',
          content: res.error || '抱歉，AI服务暂时不可用，请稍后重试。',
          timestamp: new Date(),
        }]);
      }
    } catch (error) {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: '抱歉，网络连接失败，请检查网络后重试。',
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [input, uploadedFiles, messages, conversationId]);

  // 文件上传
  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const res = await uploadApi.uploadFiles(files);
      if (res.success && res.data) {
        const newFiles: UploadedFile[] = res.data.files.map((f: any, index: number) => ({
          file: files[index],
          id: f.id,
          parsed: f.parsed,
        }));
        setUploadedFiles(prev => [...prev, ...newFiles]);
      }
    } catch (error) {
      console.error('上传失败:', error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, []);

  // 生成配单
  const handleGenerateQuotation = useCallback(async () => {
    if (!conversationId) return;
    setIsLoading(true);
    try {
      const requirements = {
        projectType: '安防监控',
        locations: [
          { name: '入口', cameraCount: 2, cameraType: '枪机' },
          { name: '停车场', cameraCount: 4, cameraType: '枪机' },
          { name: '办公楼', cameraCount: 8, cameraType: '半球' },
        ],
        brands: ['海康威视', '大华'],
      };

      const res = await chatApi.generateQuotation(conversationId, requirements);
      const quotationData = res.success ? res.data : undefined;
      if (quotationData) {
        setShowQuotation(quotationData);
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'assistant',
          content: `已为您生成配单方案，共${quotationData.products.length}项产品，总价¥${quotationData.totalPrice.toLocaleString()}。`,
          quotation: quotationData,
          timestamp: new Date(),
        }]);
      }
    } catch (error) {
      console.error('生成配单失败:', error);
    } finally {
      setIsLoading(false);
    }
  }, [conversationId]);

  const containerHeight = standalone ? 'h-full' : 'h-[600px]';

  return (
    <div className={standalone ? 'grid lg:grid-cols-3 gap-6 h-full' : 'grid lg:grid-cols-3 gap-6'}>
      <div className={standalone ? 'lg:col-span-2 h-full' : 'lg:col-span-2'}>
        <div className={`bg-white rounded-2xl shadow-xl border border-border overflow-hidden flex flex-col ${containerHeight}`}>
          <ChatHeader 
            onGenerateQuotation={handleGenerateQuotation}
            showGenerateButton={!!conversationId}
          />

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50 min-h-0">
            {messages.map((message) => (
              <MessageItem key={message.id} message={message} />
            ))}
            {isLoading && <LoadingIndicator />}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-4 border-t border-border bg-white flex-shrink-0">
            {uploadedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {uploadedFiles.map((file) => (
                  <div key={file.id} className="flex items-center gap-2 px-3 py-2 bg-secondary rounded-lg text-xs">
                    <FileText className="w-4 h-4 text-primary" />
                    <span className="truncate max-w-[150px]">{file.file.name}</span>
                    {file.parsed ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Loader2 className="w-3 h-3 animate-spin text-primary" />}
                    <button 
                      onClick={() => setUploadedFiles(prev => prev.filter(f => f.id !== file.id))} 
                      className="ml-1 p-1 hover:bg-secondary-foreground/10 rounded"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                multiple
                accept=".pdf,.docx,.xlsx,.xls,.txt,.jpg,.jpeg,.png"
                className="hidden"
              />
              <Button 
                type="button" 
                variant="outline" 
                size="icon" 
                onClick={() => fileInputRef.current?.click()} 
                disabled={isUploading}
              >
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              </Button>
              
              <input
                id="chat-input"
                name="chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="描述您的项目需求，或上传标书文件..."
                className="flex-1 px-4 py-2 bg-secondary rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                autoComplete="off"
              />
              
              <Button 
                onClick={handleSend} 
                disabled={isLoading || (!input.trim() && uploadedFiles.length === 0)}
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <QuotationSidebar showQuotation={showQuotation} />
    </div>
  );
}
