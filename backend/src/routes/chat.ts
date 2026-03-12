import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database';
import { chatCompletion, extractQuotationJSON } from '../services/llm';
import { generateQuotation } from '../services/productMatcher';
import { authenticateToken } from './auth';

const router = express.Router();

// 所有聊天路由都需要认证
router.use(authenticateToken);

// 创建新对话
router.post('/conversations', async (req, res) => {
  try {
    const db = getDb();
    const id = uuidv4();
    const userId = (req as any).userId;
    const { title = '新对话' } = req.body;

    await db.run(
      'INSERT INTO conversations (id, title, user_id) VALUES (?, ?, ?)',
      [id, title, userId]
    );

    // 添加系统欢迎消息
    const welcomeMessage = {
      id: uuidv4(),
      conversation_id: id,
      role: 'assistant',
      content: '您好！我是Cullen6 AI配单助手。请告诉我您的项目需求，或上传标书文件，我来帮您完成安防产品的选型配单。',
    };

    await db.run(
      'INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, ?, ?)',
      [welcomeMessage.id, welcomeMessage.conversation_id, welcomeMessage.role, welcomeMessage.content]
    );

    res.json({
      success: true,
      data: {
        id,
        title,
        messages: [welcomeMessage],
      },
    });
  } catch (error) {
    console.error('创建对话失败:', error);
    res.status(500).json({ success: false, error: '创建对话失败' });
  }
});

// 获取对话列表
router.get('/conversations', async (req, res) => {
  try {
    const db = getDb();
    const userId = (req as any).userId;

    const query = 'SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC';
    const params = [userId];

    const conversations = await db.all(query, params);

    res.json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error('获取对话列表失败:', error);
    res.status(500).json({ success: false, error: '获取对话列表失败' });
  }
});

// 获取对话详情
router.get('/conversations/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const userId = (req as any).userId;

    const conversation = await db.get('SELECT * FROM conversations WHERE id = ? AND user_id = ?', [id, userId]);
    if (!conversation) {
      return res.status(404).json({ success: false, error: '对话不存在或无权访问' });
    }

    const messages = await db.all(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
      id
    );

    res.json({
      success: true,
      data: {
        ...conversation,
        messages: messages.map((m: any) => ({
          ...m,
          attachments: m.attachments ? JSON.parse(m.attachments) : undefined,
        })),
      },
    });
  } catch (error) {
    console.error('获取对话详情失败:', error);
    res.status(500).json({ success: false, error: '获取对话详情失败' });
  }
});

// 发送消息
router.post('/conversations/:id/messages', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const userId = (req as any).userId;
    const { content, attachments } = req.body;

    // 验证对话所有权
    const conversation = await db.get('SELECT * FROM conversations WHERE id = ? AND user_id = ?', [id, userId]);
    if (!conversation) {
      return res.status(404).json({ success: false, error: '对话不存在或无权访问' });
    }

    // 保存用户消息
    const userMessageId = uuidv4();
    await db.run(
      'INSERT INTO messages (id, conversation_id, role, content, attachments) VALUES (?, ?, ?, ?, ?)',
      [userMessageId, id, 'user', content, attachments ? JSON.stringify(attachments) : null]
    );

    // 获取历史消息
    const historyMessages = await db.all(
      'SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
      id
    );

    // 调用LLM生成回复
    const aiResponse = await chatCompletion({
      messages: historyMessages.map((m: any) => ({
        role: m.role as any,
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
      id
    );

    res.json({
      success: true,
      data: {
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
      },
    });
  } catch (error) {
    console.error('发送消息失败:', error);
    res.status(500).json({ success: false, error: '发送消息失败' });
  }
});

// 生成配单
router.post('/conversations/:id/quotation', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const userId = (req as any).userId;
    const { requirements } = req.body;

    // 验证对话所有权
    const conversation = await db.get('SELECT * FROM conversations WHERE id = ? AND user_id = ?', [id, userId]);
    if (!conversation) {
      return res.status(404).json({ success: false, error: '对话不存在或无权访问' });
    }

    // 生成配单
    const quotation = await generateQuotation(requirements);

    // 保存配单
    const quotationId = uuidv4();
    await db.run(
      `INSERT INTO quotations (id, conversation_id, title, products, total_price, deviation_analysis, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        quotationId,
        id,
        `${requirements.projectType}配单方案`,
        JSON.stringify(quotation.products),
        quotation.totalPrice,
        JSON.stringify(quotation.products.map((p: any) => ({
          model: p.model,
          deviation: p.deviation,
          note: p.deviationNote,
        }))),
        'generated',
      ]
    );

    res.json({
      success: true,
      data: {
        quotationId,
        ...quotation,
      },
    });
  } catch (error) {
    console.error('生成配单失败:', error);
    res.status(500).json({ success: false, error: '生成配单失败' });
  }
});

// 删除对话
router.delete('/conversations/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const userId = (req as any).userId;

    // 验证对话所有权
    const conversation = await db.get('SELECT * FROM conversations WHERE id = ? AND user_id = ?', [id, userId]);
    if (!conversation) {
      return res.status(404).json({ success: false, error: '对话不存在或无权访问' });
    }

    await db.run('DELETE FROM messages WHERE conversation_id = ?', id);
    await db.run('DELETE FROM conversations WHERE id = ?', id);

    res.json({ success: true });
  } catch (error) {
    console.error('删除对话失败:', error);
    res.status(500).json({ success: false, error: '删除对话失败' });
  }
});

export default router;
