import { useState, useRef, useCallback, useEffect } from 'react';
import { 
  Upload, FileText, ChevronRight, ChevronDown, 
  Download, Loader2, Check, X, FileSpreadsheet,
  File as FileIcon, RefreshCw, FileCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { tenderService, type TenderDocument, type TenderStructure, type TenderExtraction } from '@/services/tenderService';

interface TranslationProgress {
  current: number;
  total: number;
  item: string;
  status: 'processing' | 'completed' | 'error';
  summary?: string;
}

export function TenderExtract() {
  // 状态管理
  const [currentStep, setCurrentStep] = useState<'upload' | 'analyze' | 'select' | 'extract' | 'result'>('upload');
  const [documents, setDocuments] = useState<TenderDocument[]>([]);
  const [currentDocument, setCurrentDocument] = useState<TenderDocument | null>(null);
  const [structure, setStructure] = useState<TenderStructure[]>([]);
  const [extractions, setExtractions] = useState<TenderExtraction[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isSelectAllMode, setIsSelectAllMode] = useState(false);
  
  // 翻译相关状态
  const [translationProgress, setTranslationProgress] = useState<TranslationProgress | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [documentSummary, setDocumentSummary] = useState<string | null>(null);
  const [canExport, setCanExport] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // 加载文档列表
  const loadDocuments = useCallback(async () => {
    try {
      const docs = await tenderService.getDocuments();
      setDocuments(docs);
    } catch (err) {
      console.error('加载文档列表失败:', err);
    }
  }, []);

  // 初始加载
  useEffect(() => {
    loadDocuments();
  }, []);

  // 清理轮询
  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  // 加载历史完成的文档结果
  const loadHistoryResult = async (documentId: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('加载历史文档结果:', documentId);
      
      // 获取提取结果
      const result = await tenderService.getExtractions(documentId);
      
      if (result.status === 'completed' && result.extractions.length > 0) {
        setExtractions(result.extractions);
        setDocumentSummary(result.summary || null);
        setCanExport(true);
        setIsTranslating(false);
        setProgress(100);
        
        // 进入结果步骤
        setCurrentStep('result');
        console.log('历史结果加载成功:', result.extractions.length, '条记录');
      } else {
        setError('该文档尚未完成翻译，请重新提取');
      }
    } catch (err: any) {
      console.error('加载历史结果失败:', err);
      setError(err.message || '加载历史结果失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 轮询翻译进度
  const startProgressPolling = (documentId: string) => {
    setIsTranslating(true);
    setCanExport(false);
    
    progressIntervalRef.current = setInterval(async () => {
      try {
        const progress = await tenderService.getTranslationProgress(documentId);
        setTranslationProgress(progress);
        
        // 计算进度百分比
        const percent = progress.total > 0 
          ? Math.round((progress.current / progress.total) * 100) 
          : 0;
        setProgress(percent);
        
        if (progress.status === 'completed') {
          // 翻译完成
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
          }
          setIsTranslating(false);
          setCanExport(true);
          setDocumentSummary(progress.summary || null);
          
          // 获取提取结果
          const result = await tenderService.getExtractions(documentId);
          setExtractions(result.extractions);
          if (result.summary) {
            setDocumentSummary(result.summary);
          }
          
          // 进入结果步骤
          setCurrentStep('result');
          setIsLoading(false);
        } else if (progress.status === 'error') {
          // 翻译出错
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
          }
          setIsTranslating(false);
          setError('翻译处理失败: ' + progress.item);
          setIsLoading(false);
        }
      } catch (err: any) {
        console.error('获取进度失败:', err);
        // 如果是429错误，显示提示
        if (err.response?.status === 429) {
          console.log('触发限流，稍后重试...');
        }
      }
    }, 3000);
  };

  // 文件上传
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    const allowedTypes = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedTypes.includes(ext)) {
      setError('不支持的文件格式，请上传 PDF、Word 或 Excel 文件');
      return;
    }

    setIsLoading(true);
    setProgress(0);
    setError(null);

    try {
      // 模拟进度
      const progressInterval = setInterval(() => {
        setProgress(p => Math.min(p + 10, 90));
      }, 200);

      const result = await tenderService.uploadFile(file);
      clearInterval(progressInterval);
      setProgress(100);

      setCurrentDocument(result);
      await loadDocuments();
      
      // 自动进入分析步骤
      setTimeout(() => {
        setCurrentStep('analyze');
        handleAnalyze(result.id);
      }, 500);
    } catch (err: any) {
      setError(err.message || '上传失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 分析文档
  const handleAnalyze = async (documentId: string) => {
    setIsLoading(true);
    setProgress(0);
    setError(null);

    try {
      // 模拟进度
      const progressInterval = setInterval(() => {
        setProgress(p => Math.min(p + 5, 90));
      }, 500);

      const result = await tenderService.analyzeDocument(documentId);
      clearInterval(progressInterval);
      setProgress(100);

      setStructure(result.structure);
      
      // 默认展开所有项
      const allIds = new Set<string>();
      const collectIds = (items: TenderStructure[]) => {
        items.forEach(item => {
          allIds.add(item.id);
          if (item.children) collectIds(item.children);
        });
      };
      collectIds(result.structure);
      setExpandedIds(allIds);

      // 进入选择步骤
      setTimeout(() => {
        setCurrentStep('select');
      }, 500);
    } catch (err: any) {
      setError(err.message || '分析失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 切换选择（只更新前端状态，提取时再统一保存到后端）
  const toggleSelection = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
    setIsSelectAllMode(false); // 手动选择时取消全选模式
  };

  // 切换展开
  const toggleExpanded = (id: string) => {
    const newExpanded = new Set(expandedIds);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedIds(newExpanded);
  };

  // 全选
  const selectAll = async () => {
    if (!currentDocument) return;
    
    // 前端显示全选状态
    const allIds = new Set<string>();
    const collectIds = (items: TenderStructure[]) => {
      items.forEach(item => {
        allIds.add(item.id);
        if (item.children) collectIds(item.children);
      });
    };
    collectIds(structure);
    setSelectedIds(allIds);
    setIsSelectAllMode(true);
    
    // 同时通知后端全选（使用特殊标记 "all"）
    try {
      await tenderService.selectStructure(currentDocument.id, ['all']);
    } catch (e) {
      console.log('全选同步到后端失败:', e);
    }
  };

  // 取消全选
  const deselectAll = () => {
    setSelectedIds(new Set());
    setIsSelectAllMode(false);
  };

  // 提取并翻译
  const handleExtract = async () => {
    if (!currentDocument) {
      setError('请先选择文档');
      return;
    }
    
    if (selectedIds.size === 0) {
      setError('请先选择要提取的内容范围');
      return;
    }

    setIsLoading(true);
    setProgress(0);
    setError(null);
    setTranslationProgress(null);
    setDocumentSummary(null);

    try {
      console.log('准备提取，当前选择项数:', selectedIds.size);
      
      // 保存选择到后端
      const idsToSend = isSelectAllMode ? ['all'] : Array.from(selectedIds);
      await tenderService.selectStructure(currentDocument.id, idsToSend);

      console.log('开始提取和翻译内容...');
      
      // 启动提取（后端会立即返回，实际处理在后台）
      await tenderService.extractContent(currentDocument.id);
      
      // 开始轮询进度
      startProgressPolling(currentDocument.id);
      
      // 进入提取步骤（显示进度）
      setCurrentStep('extract');
      
    } catch (err: any) {
      console.error('提取失败:', err);
      setError(err.message || '提取失败，请重试');
      setIsLoading(false);
    }
  };

  // 导出CSV
  const handleExport = async () => {
    if (!currentDocument || !canExport) return;
    try {
      await tenderService.exportCSV(currentDocument.id);
    } catch (err: any) {
      setError(err.message || '导出失败');
    }
  };

  // 重新开始
  const handleReset = () => {
    // 清理轮询
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    
    setCurrentStep('upload');
    setCurrentDocument(null);
    setStructure([]);
    setExtractions([]);
    setSelectedIds(new Set());
    setIsSelectAllMode(false);
    setProgress(0);
    setError(null);
    setTranslationProgress(null);
    setIsTranslating(false);
    setDocumentSummary(null);
    setCanExport(false);
    loadDocuments();
  };

  // 渲染步骤指示器
  const renderStepIndicator = () => {
    const steps = [
      { key: 'upload', label: '上传文件' },
      { key: 'analyze', label: '分析结构' },
      { key: 'select', label: '选择范围' },
      { key: 'extract', label: '提取翻译' },
      { key: 'result', label: '导出结果' },
    ];

    const currentIndex = steps.findIndex(s => s.key === currentStep);

    return (
      <div className="flex items-center justify-center mb-8">
        {steps.map((step, index) => (
          <div key={step.key} className="flex items-center">
            <div className={`
              flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium
              ${index <= currentIndex ? 'bg-primary text-white' : 'bg-gray-200 text-gray-500'}
            `}>
              {index < currentIndex ? (
                <Check className="w-4 h-4" />
              ) : (
                index + 1
              )}
            </div>
            <span className={`
              ml-2 text-sm font-medium
              ${index <= currentIndex ? 'text-primary' : 'text-gray-500'}
            `}>
              {step.label}
            </span>
            {index < steps.length - 1 && (
              <div className={`
                w-12 h-0.5 mx-4
                ${index < currentIndex ? 'bg-primary' : 'bg-gray-200'}
              `} />
            )}
          </div>
        ))}
      </div>
    );
  };

  // 渲染文件上传区域
  const renderUpload = () => (
    <div className="space-y-6">
      {/* 上传区域 */}
      <Card className="border-dashed border-2 hover:border-primary/50 transition-colors">
        <CardContent className="pt-12 pb-12">
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-medium text-foreground mb-2">
              上传标书文件
            </h3>
            <p className="text-sm text-muted-foreground mb-6">
              支持 PDF、Word、Excel 格式，单个文件最大 50MB
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              size="lg"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  上传中...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  选择文件
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 已有文档列表 */}
      {documents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">已有文档</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {documents.map(doc => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 cursor-pointer border"
                  onClick={async () => {
                    setCurrentDocument(doc);
                    if (doc.status === 'completed') {
                      // 已完成的文档直接跳转到结果页面
                      await loadHistoryResult(doc.id);
                    } else if (doc.status === 'analyzed') {
                      setCurrentStep('select');
                      try {
                        const structureData = await tenderService.getStructure(doc.id);
                        setStructure(structureData);
                        // 默认展开所有
                        const allIds = new Set<string>();
                        const collectIds = (items: TenderStructure[]) => {
                          items.forEach(item => {
                            allIds.add(item.id);
                            if (item.children) collectIds(item.children);
                          });
                        };
                        collectIds(structureData);
                        setExpandedIds(allIds);
                      } catch (e) {
                        console.error('加载文档结构失败:', e);
                      }
                    } else if (doc.status === 'uploaded') {
                      setCurrentStep('analyze');
                      handleAnalyze(doc.id);
                    }
                  }}
                >
                  <div className="flex items-center gap-3">
                    {doc.file_type === '.pdf' ? (
                      <FileIcon className="w-5 h-5 text-red-500" />
                    ) : doc.file_type.includes('xls') ? (
                      <FileSpreadsheet className="w-5 h-5 text-green-500" />
                    ) : (
                      <FileText className="w-5 h-5 text-blue-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium truncate max-w-[300px]">{doc.original_filename}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(doc.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.status === 'completed' && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <FileCheck className="w-3 h-3" />
                        点击查看结果
                      </span>
                    )}
                    <span className={`
                      text-xs px-2 py-1 rounded-full
                      ${doc.status === 'completed' ? 'bg-green-100 text-green-700' : ''}
                      ${doc.status === 'analyzed' ? 'bg-blue-100 text-blue-700' : ''}
                      ${doc.status === 'uploaded' ? 'bg-gray-100 text-gray-700' : ''}
                      ${doc.status === 'error' ? 'bg-red-100 text-red-700' : ''}
                    `}>
                      {doc.status === 'completed' && '已完成'}
                      {doc.status === 'analyzed' && '已分析'}
                      {doc.status === 'uploaded' && '待分析'}
                      {doc.status === 'error' && '错误'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  // 渲染文档结构树
  const renderStructureTree = (items: TenderStructure[], level = 0) => {
    return items.map(item => (
      <div key={item.id} className={level > 0 ? 'ml-6' : ''}>
        <div className="flex items-start gap-2 py-2 group">
          <Checkbox
            checked={selectedIds.has(item.id)}
            onCheckedChange={() => toggleSelection(item.id)}
            className="mt-1"
          />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              {item.children && item.children.length > 0 && (
                <button
                  onClick={() => toggleExpanded(item.id)}
                  className="p-0.5 hover:bg-gray-100 rounded"
                >
                  {expandedIds.has(item.id) ? (
                    <ChevronDown className="w-4 h-4 text-gray-500" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  )}
                </button>
              )}
              <span className="text-sm font-medium">
                {item.clause_number && (
                  <span className="text-muted-foreground mr-2">{item.clause_number}</span>
                )}
                {item.title}
              </span>
            </div>
          </div>
        </div>
        {item.children && item.children.length > 0 && expandedIds.has(item.id) && (
          renderStructureTree(item.children, level + 1)
        )}
      </div>
    ));
  };

  // 渲染选择范围
  const renderSelect = () => (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">文档结构</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={selectAll}>
              全选
            </Button>
            <Button variant="outline" size="sm" onClick={deselectAll}>
              取消全选
            </Button>
          </div>
        </CardHeader>
        <CardContent className="max-h-[400px] overflow-y-auto">
          {structure.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>未能提取文档结构</p>
              <p className="text-sm mt-1">文档可能无法解析，将提取全部内容</p>
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-4"
                onClick={() => {
                  // 创建一个默认结构包含所有内容
                  setStructure([{
                    id: 'default',
                    document_id: currentDocument?.id || '',
                    title: '全部内容',
                    level: 0,
                    content_type: 'heading',
                    is_selected: true
                  }]);
                  setSelectedIds(new Set(['default']));
                }}
              >
                继续提取全部内容
              </Button>
            </div>
          ) : (
            renderStructureTree(structure)
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          已选择 {selectedIds.size} 项
        </p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleReset}>
            重新开始
          </Button>
          <Button 
            onClick={handleExtract}
            disabled={selectedIds.size === 0 || isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                处理中...
              </>
            ) : (
              '提取并翻译'
            )}
          </Button>
        </div>
      </div>
    </div>
  );

  // 渲染翻译进度
  const renderExtractProgress = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            AI翻译处理中
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 进度条 */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">翻译进度</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
          
          {/* 当前处理项 */}
          {translationProgress && (
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-muted-foreground mb-1">正在翻译：</p>
              <p className="text-sm font-medium truncate">
                {translationProgress.item}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {translationProgress.current} / {translationProgress.total} 条目
              </p>
            </div>
          )}
          
          <p className="text-sm text-muted-foreground text-center">
            正在调用AI模型进行翻译，请稍候...
          </p>
        </CardContent>
      </Card>
    </div>
  );

  // 渲染结果
  const renderResult = () => (
    <div className="space-y-4">
      {/* 文档概括 */}
      {documentSummary && (
        <Card className="bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2 text-blue-900">
              <FileCheck className="w-5 h-5" />
              项目概况（AI生成）
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-blue-800 whitespace-pre-line leading-relaxed">
              {documentSummary}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* 提取结果预览 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            提取结果预览
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({extractions.length} 条)
            </span>
          </CardTitle>
          <Button 
            onClick={handleExport}
            disabled={!canExport || isTranslating}
            className={!canExport ? 'opacity-50 cursor-not-allowed' : ''}
          >
            {!canExport ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                处理中...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                导出CSV
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="max-h-[400px] overflow-y-auto space-y-2">
            {extractions.slice(0, 50).map((item, index) => (
              <div key={item.id || index} className="p-2 border-b last:border-b-0">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  {item.clause_number && (
                    <span className="font-medium">{item.clause_number}</span>
                  )}
                  <span>Level {item.level}</span>
                </div>
                <p className="text-sm">{item.content_chinese || item.content_original}</p>
              </div>
            ))}
            {extractions.length > 50 && (
              <p className="text-center text-sm text-muted-foreground py-2">
                ... 还有 {extractions.length - 50} 条内容，请导出CSV查看完整结果 ...
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button variant="outline" onClick={handleReset}>
          <RefreshCw className="w-4 h-4 mr-2" />
          重新开始
        </Button>
        <Button 
          onClick={handleExport}
          disabled={!canExport || isTranslating}
        >
          {!canExport ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              处理中...
            </>
          ) : (
            <>
              <Download className="w-4 h-4 mr-2" />
              导出CSV
            </>
          )}
        </Button>
      </div>
    </div>
  );

  // 渲染当前步骤
  const renderCurrentStep = () => {
    switch (currentStep) {
      case 'upload':
        return renderUpload();
      case 'analyze':
      case 'select':
        return renderSelect();
      case 'extract':
        return renderExtractProgress();
      case 'result':
        return renderResult();
      default:
        return renderUpload();
    }
  };

  return (
    <div className="space-y-6">
      {/* 步骤指示器 */}
      {renderStepIndicator()}

      {/* 错误提示 */}
      {error && (
        <Alert variant="destructive">
          <X className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 当前步骤内容 */}
      {renderCurrentStep()}
    </div>
  );
}
