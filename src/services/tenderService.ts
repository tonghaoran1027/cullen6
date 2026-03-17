import axios from 'axios';

const API_BASE = '/api/tender';

// 类型定义
export interface TenderDocument {
  id: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  status: 'uploaded' | 'analyzing' | 'analyzed' | 'extracting' | 'completed' | 'error';
  created_at: string;
  updated_at: string;
}

export interface TenderStructure {
  id: string;
  document_id: string;
  parent_id?: string;
  clause_number?: string;
  title: string;
  level: number;
  content_type: 'heading' | 'content';
  page_number?: number;
  is_selected: boolean;
  children?: TenderStructure[];
}

export interface TenderExtraction {
  id: string;
  document_id: string;
  structure_id?: string;
  clause_number?: string;
  level: number;
  content_original: string;
  content_chinese?: string;
  translation_status: 'pending' | 'translating' | 'completed' | 'error';
  compliance?: string;
  remarks?: string;
}

// 获取token
const TOKEN_KEY = 'cullen6_token';

const getAuthHeaders = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    Authorization: `Bearer ${token}`
  };
};

export const tenderService = {
  // 上传文件
  async uploadFile(file: File): Promise<TenderDocument> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await axios.post(`${API_BASE}/upload`, formData, {
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'multipart/form-data'
      }
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '上传失败');
    }

    return response.data.data;
  },

  // 分析文档
  async analyzeDocument(documentId: string): Promise<{ structure: TenderStructure[] }> {
    const response = await axios.post(`${API_BASE}/analyze/${documentId}`, {}, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '分析失败');
    }

    return response.data.data;
  },

  // 获取文档结构
  async getStructure(documentId: string): Promise<TenderStructure[]> {
    const response = await axios.get(`${API_BASE}/structure/${documentId}`, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '获取结构失败');
    }

    return response.data.data;
  },

  // 选择结构范围
  async selectStructure(documentId: string, selectedIds: string[]): Promise<void> {
    const response = await axios.post(
      `${API_BASE}/select/${documentId}`,
      { selectedIds },
      { headers: getAuthHeaders() }
    );

    if (!response.data.success) {
      throw new Error(response.data.error || '选择失败');
    }
  },

  // 提取内容
  async extractContent(documentId: string): Promise<{ extractionCount: number }> {
    const response = await axios.post(`${API_BASE}/extract/${documentId}`, {}, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '提取失败');
    }

    return response.data.data;
  },

  // 获取翻译进度
  async getTranslationProgress(documentId: string): Promise<{
    current: number;
    total: number;
    item: string;
    status: 'processing' | 'completed' | 'error';
    summary?: string;
  }> {
    const response = await axios.get(`${API_BASE}/progress/${documentId}`, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '获取进度失败');
    }

    return response.data.data;
  },

  // 获取提取结果
  async getExtractions(documentId: string): Promise<{
    extractions: TenderExtraction[];
    status: string;
    summary: string | null;
  }> {
    const response = await axios.get(`${API_BASE}/extractions/${documentId}`, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '获取提取结果失败');
    }

    return response.data.data;
  },

  // 导出CSV
  async exportCSV(documentId: string): Promise<void> {
    const response = await axios.get(`${API_BASE}/export/${documentId}`, {
      headers: getAuthHeaders(),
      responseType: 'blob'
    });

    // 创建下载链接
    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    // 从Content-Disposition获取文件名
    const contentDisposition = response.headers['content-disposition'];
    let filename = 'extracted.csv';
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="(.+)"/);
      if (filenameMatch) {
        filename = filenameMatch[1];
      }
    }

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // 获取文档列表
  async getDocuments(): Promise<TenderDocument[]> {
    const response = await axios.get(`${API_BASE}/list`, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '获取列表失败');
    }

    return response.data.data;
  },

  // 删除文档
  async deleteDocument(documentId: string): Promise<void> {
    const response = await axios.delete(`${API_BASE}/${documentId}`, {
      headers: getAuthHeaders()
    });

    if (!response.data.success) {
      throw new Error(response.data.error || '删除失败');
    }
  }
};
