import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database';
import { chatCompletion, extractQuotationJSON, ChatMessage } from '../services/llm';
import { generateQuotation, Requirements } from '../services/productMatcher';
import { authenticateToken } from './auth';

const router = express.Router();

// 所有聊天路由都需要认证
router.use(authenticateToken);

// 类型导入
import type { Request } from 'express';

// 错误响应辅助函数
function errorResponse(res: express.Response, status: number, message: string): void {
  res.status(status).json({ success: false, error: message });
}

// 成功响应辅助函数
function successResponse<T>(res: express.Response, data: T): void {
  res.json({ success: true, data });
}

// 验证对话所有权
async function validateConversationOwnership(
  conversationId: string, 
  userId: number
): Promise<{ id: string; title: string; user_id: number } | null | undefined> {
  const db = getDb();
  return db.get<{ id: string; title: string; user_id: number }>(
    'SELECT id, title, user_id FROM conversations WHERE id = ? AND user_id = ?',
    [conversationId, userId]
  );
}

// 默认欢迎消息
const WELCOME_MESSAGE = '您好！我是Cullen6 AI配单助手。请告诉我您的项目需求，或上传标书文件，我来帮您完成安防产品的选型配单。';

// 消息接口
interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: unknown;
  created_at?: string;
}

// 创建新对话
router.post('/conversations', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const id = uuidv4();
    const { title = '新对话' } = req.body;

    await db.run(
      'INSERT INTO conversations (id, title, user_id) VALUES (?, ?, ?)',
      [id, title, userId]
    );

    // 添加系统欢迎消息
    const welcomeMessage: Message = {
      id: uuidv4(),
      conversation_id: id,
      role: 'assistant',
      content: WELCOME_MESSAGE,
    };

    await db.run(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)',
      [welcomeMessage.id, welcomeMessage.conversation_id, welcomeMessage.role, welcomeMessage.content]
    );

    successResponse(res, { id, title, messages: [welcomeMessage] });
  } catch (error) {
    console.error('创建对话失败:', error);
    errorResponse(res, 500, '创建对话失败');
  }
});

// 获取对话列表
router.get('/conversations', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const conversations = await db.all(
      'SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC',
      [userId]
    );

    successResponse(res, conversations);
  } catch (error) {
    console.error('获取对话列表失败:', error);
    errorResponse(res, 500, '获取对话列表失败');
  }
});

// 解析附件
function parseAttachments(attachmentsStr: string | null | undefined): unknown {
  if (!attachmentsStr) return undefined;
  try {
    return JSON.parse(attachmentsStr);
  } catch {
    return undefined;
  }
}

// 获取对话详情
router.get('/conversations/:id', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const { id } = req.params;
    const conversation = await db.get(
      'SELECT * FROM conversations WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    
    if (!conversation) {
      return errorResponse(res, 404, '对话不存在或无权访问');
    }

    const messages = await db.all<Message & { attachments?: string }>(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
      [id]
    );

    successResponse(res, {
      ...conversation,
      messages: (Array.isArray(messages) ? messages : []).map((m: Message & { attachments?: string }) => ({
        ...m,
        attachments: parseAttachments(m.attachments),
      })),
    });
  } catch (error) {
    console.error('获取对话详情失败:', error);
    errorResponse(res, 500, '获取对话详情失败');
  }
});

// 发送消息
router.post('/conversations/:id/messages', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const { id } = req.params;
    const { content, attachments } = req.body;

    // 验证对话所有权
    const conversation = await validateConversationOwnership(id, userId);
    if (!conversation) {
      return errorResponse(res, 404, '对话不存在或无权访问');
    }

    // 保存用户消息
    const userMessageId = uuidv4();
    await db.run(
      'INSERT INTO messages (id, conversation_id, role, content, attachments) VALUES (?, ?, ?, ?, ?)',
      [userMessageId, id, 'user', content, attachments ? JSON.stringify(attachments) : null]
    );

    // 获取历史消息（限制最近50条以优化性能）
    const historyMessages = await db.all<{ role: string; content: string }>(
      'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 50',
      [id]
    );

    // 调用LLM生成回复
    const aiResponse = await chatCompletion({
      messages: (Array.isArray(historyMessages) ? historyMessages : []).map((m: { role: string; content: string }) => ({
        role: m.role as ChatMessage['role'],
        content: m.content,
      })),
    });

    // 保存AI回复
    const aiMessageId = uuidv4();
    await db.run(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)',
      [aiMessageId, id, 'assistant', aiResponse]
    );

    // 检查是否包含配单JSON
    const quotationData = extractQuotationJSON(aiResponse);

    // 更新对话时间
    await db.run(
      'UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    successResponse(res, {
      userMessage: {
        id: userMessageId,
        role: 'user',
        content,
        attachments,
      },
      aiMessage: {
        id: aiMessageId,
        role: 'assistant',
        content: aiResponse,
      },
      quotation: quotationData,
    });
  } catch (error) {
    console.error('发送消息失败:', error);
    errorResponse(res, 500, '发送消息失败');
  }
});

// 生成配单
router.post('/conversations/:id/quotation', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const { id } = req.params;
    const { requirements } = req.body as { requirements: Requirements & { projectType?: string } };

    // 验证对话所有权
    const conversation = await validateConversationOwnership(id, userId);
    if (!conversation) {
      return errorResponse(res, 404, '对话不存在或无权访问');
    }

    // 生成配单
    const quotation = generateQuotation(requirements);

    // 构建偏离分析
    const deviationAnalysis = quotation.products.map(p => ({
      model: p.name,
      deviation: '符合',
      note: '',
    }));

    // 保存配单
    const quotationId = uuidv4();
    await db.run(
      `INSERT INTO quotations (id, conversation_id, title, products, total_price, deviation_analysis, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        quotationId,
        id,
        `${requirements.projectType || '项目'}配单方案`,
        JSON.stringify(quotation.products),
        quotation.totalPrice,
        JSON.stringify(deviationAnalysis),
        'generated',
      ]
    );

    successResponse(res, { quotationId, ...quotation });
  } catch (error) {
    console.error('生成配单失败:', error);
    errorResponse(res, 500, '生成配单失败');
  }
});

// 删除对话
router.delete('/conversations/:id', async (req, res) => {
  try {
    const db = getDb();
    const userId = req.userId;
    if (!userId) {
      return errorResponse(res, 401, '未授权');
    }

    const { id } = req.params;

    // 验证对话所有权
    const conversation = await validateConversationOwnership(id, userId);
    if (!conversation) {
      return errorResponse(res, 404, '对话不存在或无权访问');
    }

    // 使用事务确保数据一致性
    await db.run('BEGIN TRANSACTION');
    try {
      await db.run('DELETE FROM messages WHERE conversation_id = ?', [id]);
      await db.run('DELETE FROM conversations WHERE id = ?', [id]);
      await db.run('COMMIT');
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }

    successResponse(res, null);
  } catch (error) {
    console.error('删除对话失败:', error);
    errorResponse(res, 500, '删除对话失败');
  }
});

export default router;
