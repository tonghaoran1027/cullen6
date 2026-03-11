import { Router } from 'express';
import { sendToOpenClawWithProducts, streamFromOpenClaw } from '../services/openclaw';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// 存储会话映射
const sessionMap = new Map<string, string>();

/**
 * 发送消息到 cullen6 (通过 OpenClaw)
 * POST /api/openclaw/chat
 * 
 * 流程：
 * 1. 后端调用 OpenClaw 分析需求
 * 2. 如果是配单查询，调用本地产品库
 * 3. 将产品数据传给 OpenClaw 生成专业回复
 * 4. 返回给前端
 */
router.post('/chat', async (req, res) => {
  try {
    const { message, sessionId, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        error: '消息内容不能为空'
      });
    }

    console.log('[cullen6] 收到消息:', message.substring(0, 50));

    // 调用 OpenClaw 处理（包含产品库查询）
    const result = await sendToOpenClawWithProducts(message, sessionId, history);

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error || '处理失败'
      });
    }

    // 保存会话映射
    if (result.data?.sessionKey) {
      sessionMap.set(sessionId || 'default', result.data.sessionKey);
    }

    res.json({
      success: true,
      data: {
        message: result.data?.message,
        sessionId: sessionId || uuidv4()
      }
    });
  } catch (error: any) {
    console.error('cullen6 处理错误:', error);
    res.status(500).json({
      success: false,
      error: error.message || '服务器内部错误'
    });
  }
});

/**
 * 流式发送消息
 * POST /api/openclaw/chat/stream
 */
router.post('/chat/stream', async (req, res) => {
  try {
    const { message, sessionId, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        error: '消息内容不能为空'
      });
    }

    // 设置SSE响应头
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const newSessionId = sessionId || uuidv4();

    try {
      // 发送开始标记
      res.write(`data: ${JSON.stringify({ type: 'start', sessionId: newSessionId })}\n\n`);

      // 流式获取响应
      for await (const chunk of streamFromOpenClaw(message, sessionId, history)) {
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      }

      // 发送结束标记
      res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`);
      res.end();

    } catch (streamError: any) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: streamError.message })}\n\n`);
      res.end();
    }
  } catch (error: any) {
    console.error('流式接口错误:', error);
    res.status(500).json({
      success: false,
      error: error.message || '服务器内部错误'
    });
  }
});

/**
 * 健康检查
 * GET /api/openclaw/health
 */
router.get('/health', async (req, res) => {
  const { checkOpenClawHealth } = await import('../services/openclaw');
  const isHealthy = await checkOpenClawHealth();
  
  res.json({
    success: true,
    data: {
      healthy: isHealthy,
      timestamp: new Date().toISOString()
    }
  });
});

export default router;
