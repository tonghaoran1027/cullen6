// API 客户端
// 自动检测 API 地址：开发环境用 localhost，生产环境用相对路径
const isDevelopment = import.meta.env.DEV;
const API_BASE_URL = isDevelopment
  ? 'http://localhost:3001/api'
  : '/api';

// 存储键名常量
const STORAGE_KEYS: { readonly token: string; readonly user: string } = {
  token: 'cullen6_token',
  user: 'cullen6_user',
};

// API 响应类型
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// 通用错误类型
export class ApiError extends Error {
  status?: number;
  data?: unknown;
  
  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// 获取认证 token
function getAuthToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.token);
  } catch {
    return null;
  }
}

// 清除认证信息
function clearAuth(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
  } catch {
    // 忽略清除错误
  }
}

// 构建请求头
function buildHeaders(includeAuth = true): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (includeAuth) {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return headers;
}

// 通用请求函数
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  const config: RequestInit = {
    ...options,
    headers: {
      ...buildHeaders(),
      ...(options.headers as Record<string, string>),
    },
  };

  try {
    const response = await fetch(url, config);
    
    // 处理非JSON响应
    const contentType = response.headers.get('content-type');
    if (!contentType?.includes('application/json')) {
      if (!response.ok) {
        throw new ApiError(`HTTP ${response.status}: ${response.statusText}`, response.status);
      }
      return { success: true, data: undefined as T };
    }

    const data = await response.json();

    if (!response.ok) {
      // 401 未授权，清除登录状态
      if (response.status === 401) {
        clearAuth();
        window.dispatchEvent(new Event('auth:logout'));
      }
      return { success: false, error: data.error || `请求失败 (${response.status})` };
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      return { success: false, error: error.message };
    }
    if (error instanceof TypeError && error.message.includes('fetch')) {
      return { success: false, error: '网络请求失败，请确保后端服务已启动' };
    }
    return { success: false, error: error instanceof Error ? error.message : '未知错误' };
  }
}

// 导出 api 实例供其他服务使用
export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, data?: unknown) => 
    request<T>(endpoint, { method: 'POST', body: JSON.stringify(data) }),
  put: <T>(endpoint: string, data?: unknown) => 
    request<T>(endpoint, { method: 'PUT', body: JSON.stringify(data) }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
  
  // 原始请求（用于文件下载等）
  raw: (endpoint: string, options?: RequestInit) => 
    fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: buildHeaders(),
    }),
};

// 消息类型
export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: unknown;
  created_at?: string;
}

// 对话类型
export interface Conversation {
  id: string;
  title: string;
  user_id?: string;
  status?: string;
  messages?: Message[];
  created_at?: string;
  updated_at?: string;
}

// 发送消息响应
export interface SendMessageResponse {
  userMessage: Message;
  aiMessage: Message;
  quotation: unknown;
}

// 对话相关 API
export const chatApi = {
  // 创建对话
  createConversation: (title?: string) =>
    request<Conversation>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  // 获取对话列表
  getConversations: () =>
    request<Conversation[]>('/chat/conversations'),

  // 获取对话详情
  getConversation: (id: string) =>
    request<Conversation>(`/chat/conversations/${id}`),

  // 发送消息
  sendMessage: (conversationId: string, content: string, attachments?: unknown[]) =>
    request<SendMessageResponse>(`/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, attachments }),
    }),

  // 生成配单
  generateQuotation: (conversationId: string, requirements: Record<string, unknown>) =>
    request<GenerateQuotationResponse>(`/chat/conversations/${conversationId}/quotation`, {
      method: 'POST',
      body: JSON.stringify({ requirements }),
    }),

  // 删除对话
  deleteConversation: (id: string) =>
    request<void>(`/chat/conversations/${id}`, {
      method: 'DELETE',
    }),
};

// 文件上传响应
export interface UploadResponse {
  files: Array<{
    filename: string;
    originalname: string;
    url: string;
  }>;
}

// 文件上传 API
export const uploadApi = {
  uploadFiles: async (files: FileList): Promise<ApiResponse<UploadResponse>> => {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    try {
      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: {
          ...(getAuthToken() ? { 'Authorization': `Bearer ${getAuthToken()}` } : {}),
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '上传失败' }));
        return { success: false, error: errorData.error || `上传失败 (${response.status})` };
      }

      return await response.json();
    } catch (error) {
      if (error instanceof TypeError && error.message.includes('fetch')) {
        return { success: false, error: '上传失败，请确保后端服务已启动' };
      }
      return { success: false, error: error instanceof Error ? error.message : '上传失败' };
    }
  },
};

// 产品类型
export interface Product {
  id: string;
  name: string;
  model: string;
  brand: string;
  category: string;
  subcategory?: string;
  specs?: Record<string, unknown>;
  price?: number;
  stock?: number;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

// 产品查询参数
export interface ProductQueryParams {
  category?: string;
  brand?: string;
  keyword?: string;
  page?: number;
  limit?: number;
}

// 产品类目
export interface CategoryInfo {
  subcategories: string[];
  count: number;
}

// 品牌信息
export interface BrandInfo {
  id: string;
  name: string;
  logo?: string;
}

// 产品相关 API
export const productApi = {
  // 获取产品列表
  getProducts: (params?: ProductQueryParams) => {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          queryParams.append(key, String(value));
        }
      });
    }
    const queryString = queryParams.toString();
    return request<Product[]>(`/products${queryString ? `?${queryString}` : ''}`);
  },

  // 获取产品详情
  getProduct: (id: string) =>
    request<Product>(`/products/${id}`),

  // 智能匹配产品
  matchProducts: (requirements: Record<string, unknown>) =>
    request<Product[]>('/products/match', {
      method: 'POST',
      body: JSON.stringify(requirements),
    }),

  // 获取产品类目
  getCategories: () =>
    request<Record<string, CategoryInfo>>('/products/categories/list'),

  // 获取品牌列表
  getBrands: () =>
    request<BrandInfo[]>('/products/brands/list'),
};

// 配单项类型
export interface QuotationItem {
  id: string;
  name: string;
  model: string;
  brand: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  specs?: string;
  deviation?: '符合' | '部分符合' | '不符合';
  deviationNote?: string;
}

// 配单类型
export interface Quotation {
  id: string;
  conversationId?: string;
  title: string;
  products: QuotationItem[];
  totalPrice: number;
  deviationAnalysis?: unknown;
  status: 'draft' | 'generated' | 'confirmed';
  createdAt: string;
  updatedAt?: string;
}

// 生成配单响应
export interface GenerateQuotationResponse {
  quotationId: string;
  id: string;
  products: Product[];
  totalPrice: number;
  createdAt: string;
}

// 配单相关 API
export const quotationApi = {
  // 获取配单列表
  getQuotations: (conversationId?: string) => {
    const queryParams = new URLSearchParams();
    if (conversationId) {
      queryParams.append('conversationId', conversationId);
    }
    const queryString = queryParams.toString();
    return request<Quotation[]>(`/quotation${queryString ? `?${queryString}` : ''}`);
  },

  // 获取配单详情
  getQuotation: (id: string) =>
    request<Quotation>(`/quotation/${id}`),

  // 创建配单
  createQuotation: (conversationId: string, requirements: Record<string, unknown>) =>
    request<Quotation>('/quotation', {
      method: 'POST',
      body: JSON.stringify({ conversationId, requirements }),
    }),

  // 导出配单
  exportQuotation: (id: string, format: 'json' | 'excel' = 'json') =>
    api.raw(`/quotation/${id}/export?format=${format}`),

  // 更新配单
  updateQuotation: (id: string, data: Partial<Quotation>) =>
    request<void>(`/quotation/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // 删除配单
  deleteQuotation: (id: string) =>
    request<void>(`/quotation/${id}`, {
      method: 'DELETE',
    }),
};

// OpenClaw 消息类型
export interface OpenClawMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// OpenClaw 响应
export interface OpenClawResponse {
  message: string;
  sessionId: string;
}

// 流式响应数据
interface StreamChunk {
  type: 'chunk' | 'end' | 'error';
  content?: string;
  error?: string;
}

// OpenClaw API - 用于AI配单对话框
export const openclawApi = {
  // 发送消息到OpenClaw
  sendMessage: (message: string, sessionId?: string, history?: OpenClawMessage[]) =>
    request<OpenClawResponse>('/openclaw/chat', {
      method: 'POST',
      body: JSON.stringify({ message, sessionId, history }),
    }),

  // 流式发送消息
  streamMessage: async (
    message: string,
    onChunk: (chunk: string) => void,
    onComplete: (fullMessage: string) => void,
    onError: (error: string) => void,
    sessionId?: string,
    history?: OpenClawMessage[]
  ): Promise<void> => {
    try {
      const response = await fetch(`${API_BASE_URL}/openclaw/chat/stream`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(getAuthToken() ? { 'Authorization': `Bearer ${getAuthToken()}` } : {}),
        },
        body: JSON.stringify({ message, sessionId, history }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '请求失败' }));
        onError(errorData.error || `请求失败 (${response.status})`);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        onError('无法读取响应');
        return;
      }

      const decoder = new TextDecoder();
      let fullMessage = '';
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          
          // 保留最后不完整的行
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            
            const data = line.slice(6).trim();
            if (data === '[DONE]' || !data) continue;
            
            try {
              const parsed = JSON.parse(data) as StreamChunk;
              
              switch (parsed.type) {
                case 'chunk':
                  if (parsed.content) {
                    fullMessage += parsed.content;
                    onChunk(parsed.content);
                  }
                  break;
                case 'end':
                  onComplete(fullMessage);
                  return;
                case 'error':
                  onError(parsed.error || '流式响应错误');
                  return;
              }
            } catch {
              // 忽略解析错误，继续处理下一行
            }
          }
        }

        // 处理缓冲区中剩余的数据
        if (buffer.startsWith('data: ')) {
          const data = buffer.slice(6).trim();
          if (data && data !== '[DONE]') {
            try {
              const parsed = JSON.parse(data) as StreamChunk;
              if (parsed.type === 'chunk' && parsed.content) {
                fullMessage += parsed.content;
                onChunk(parsed.content);
              }
            } catch {
              // 忽略解析错误
            }
          }
        }

        onComplete(fullMessage);
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : '网络请求失败');
    }
  },

  // 检查OpenClaw健康状态
  checkHealth: () =>
    request<{ healthy: boolean }>('/openclaw/health'),
};
