// API 客户端
// 自动检测 API 地址：开发环境用 localhost，生产环境用相对路径
const isDevelopment = import.meta.env.DEV;
const API_BASE_URL = isDevelopment
  ? 'http://localhost:3001/api'
  : '/api';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// 获取认证 token
function getAuthToken(): string | null {
  return localStorage.getItem('cullen6_token');
}

// 通用请求函数
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // 添加认证头
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    headers,
    ...options,
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      // 401 未授权，清除登录状态
      if (response.status === 401) {
        localStorage.removeItem('cullen6_token');
        localStorage.removeItem('cullen6_user');
      }
      return { success: false, error: data.error || '请求失败' };
    }

    return data;
  } catch (error) {
    return { success: false, error: '网络请求失败，请确保后端服务已启动' };
  }
}

// 导出 api 实例供其他服务使用
export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  post: <T>(endpoint: string, data?: any) => request<T>(endpoint, { method: 'POST', body: JSON.stringify(data) }),
  put: <T>(endpoint: string, data?: any) => request<T>(endpoint, { method: 'PUT', body: JSON.stringify(data) }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
};

// 对话相关 API
export const chatApi = {
  // 创建对话
  createConversation: (title?: string) =>
    request<{ id: string; title: string; messages: any[] }>('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  // 获取对话列表
  getConversations: () =>
    request<any[]>('/chat/conversations'),

  // 获取对话详情
  getConversation: (id: string) =>
    request<any>(`/chat/conversations/${id}`),

  // 发送消息
  sendMessage: (conversationId: string, content: string, attachments?: any[]) =>
    request<{
      userMessage: any;
      aiMessage: any;
      quotation: any;
    }>(`/chat/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content, attachments }),
    }),

  // 生成配单
  generateQuotation: (conversationId: string, requirements: any) =>
    request<any>(`/chat/conversations/${conversationId}/quotation`, {
      method: 'POST',
      body: JSON.stringify({ requirements }),
    }),

  // 删除对话
  deleteConversation: (id: string) =>
    request<void>(`/chat/conversations/${id}`, {
      method: 'DELETE',
    }),
};

// 文件上传 API
export const uploadApi = {
  uploadFiles: async (files: FileList): Promise<ApiResponse<any>> => {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    try {
      // 获取认证 token
      const token = getAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      return await response.json();
    } catch (error) {
      return { success: false, error: '上传失败，请确保后端服务已启动' };
    }
  },
};

// 产品相关 API
export const productApi = {
  // 获取产品列表
  getProducts: (params?: { category?: string; brand?: string; keyword?: string; page?: number; limit?: number }) => {
    const queryParams = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value) queryParams.append(key, String(value));
      });
    }
    return request<any>(`/products?${queryParams.toString()}`);
  },

  // 获取产品详情
  getProduct: (id: string) =>
    request<any>(`/products/${id}`),

  // 智能匹配产品
  matchProducts: (requirements: any) =>
    request<any>('/products/match', {
      method: 'POST',
      body: JSON.stringify(requirements),
    }),

  // 获取产品类目
  getCategories: () =>
    request<Record<string, { subcategories: string[]; count: number }>>('/products/categories/list'),

  // 获取品牌列表
  getBrands: () =>
    request<any[]>('/products/brands/list'),
};

// 配单相关 API
export const quotationApi = {
  // 获取配单列表
  getQuotations: (conversationId?: string) => {
    const query = conversationId ? `?conversationId=${conversationId}` : '';
    return request<any[]>(`/quotation${query}`);
  },

  // 获取配单详情
  getQuotation: (id: string) =>
    request<any>(`/quotation/${id}`),

  // 创建配单
  createQuotation: (conversationId: string, requirements: any) =>
    request<any>('/quotation', {
      method: 'POST',
      body: JSON.stringify({ conversationId, requirements }),
    }),

  // 导出配单
  exportQuotation: (id: string, format: 'json' | 'excel' = 'json') =>
    fetch(`${API_BASE_URL}/quotation/${id}/export?format=${format}`),

  // 更新配单
  updateQuotation: (id: string, data: any) =>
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

// OpenClaw API - 用于AI配单对话框
export const openclawApi = {
  // 发送消息到OpenClaw
  sendMessage: (message: string, sessionId?: string, history?: any[]) =>
    request<{
      message: string;
      sessionId: string;
    }>('/openclaw/chat', {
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
    history?: any[]
  ) => {
    try {
      const response = await fetch(`${API_BASE_URL}/openclaw/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, sessionId, history }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        onError(errorData.error || '请求失败');
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        onError('无法读取响应');
        return;
      }

      const decoder = new TextDecoder();
      let fullMessage = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
              const parsed = JSON.parse(data);
              if (parsed.type === 'chunk' && parsed.content) {
                fullMessage += parsed.content;
                onChunk(parsed.content);
              } else if (parsed.type === 'end') {
                onComplete(fullMessage);
                return;
              } else if (parsed.type === 'error') {
                onError(parsed.error || '流式响应错误');
                return;
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }

      onComplete(fullMessage);
    } catch (error) {
      onError('网络请求失败');
    }
  },

  // 检查OpenClaw健康状态
  checkHealth: () =>
    request<{ healthy: boolean }>('/openclaw/health'),
};
