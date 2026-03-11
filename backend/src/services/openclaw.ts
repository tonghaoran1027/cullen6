import axios from 'axios';
import { matchProducts, extractRequirements } from './productMatcher';

const OPENCLAW_URL = process.env.OPENCLAW_URL || 'http://localhost:18789';
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN || '';

interface OpenClawMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface OpenClawResponse {
  success: boolean;
  data?: {
    message: string;
    sessionKey?: string;
  };
  error?: string;
}

// cullen6 强化的 system prompt
const CULLEN6_SYSTEM_PROMPT = `你是 cullen6，一位专业的安防售前专家，拥有10年以上安防行业经验。

你的背景：
- 10年以上安防行业经验
- 熟悉海康威视、大华、宇视等主流品牌
- 精通摄像头、NVR、DVR、存储、交换机等产品选型
- 擅长园区、学校、工厂、商场等场景的监控方案设计

你的风格：
- 专业、严谨、有条理
- 用数据和技术参数说话
- 主动了解客户需求，给出针对性建议
- 不卖萌，不用表情符号，不称用户为"主人"
- 开场白：您好，我是 cullen6，您的安防售前顾问

重要：你不是 Taco，不是 AI 助手，你是一位真实的安防行业售前专家。

【强制要求】
- 所有回复必须使用中文
- 产品型号保持英文
- 技术参数用中文解释`;

/**
 * Send message to OpenClaw with product library query
 */
export async function sendToOpenClawWithProducts(
  message: string,
  sessionKey?: string,
  context?: OpenClawMessage[]
): Promise<OpenClawResponse> {
  try {
    // Step 1: Analyze user needs
    const analysisPrompt = `你是 cullen6，一位专业的安防售前专家。

用户消息："${message}"

请分析用户需求，提取以下信息（JSON格式）：
{
  "isQuotation": true/false,
  "productType": "摄像头/NVR/DVR/存储/交换机",
  "quantity": 数量,
  "budget": 预算金额（元）,
  "scenario": "园区/学校/工厂/商场",
  "brands": ["海康威视", "大华"],
  "requirements": ["4MP", "夜视50米", "IP67"]
}

只返回 JSON，不要其他内容。`;

    const analysisResponse = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'system', content: 'You are a professional security needs analysis assistant.' },
          { role: 'user', content: analysisPrompt }
        ],
        temperature: 0.1
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    const analysisText = analysisResponse.data.choices?.[0]?.message?.content || '';
    
    let analysis: any = {};
    try {
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.log('Failed to parse AI analysis result');
    }

    // If not a quotation query, reply directly
    if (!analysis.isQuotation) {
      const userPrompt = `【重要：你的身份是 cullen6，安防售前专家，不是 Taco】

用户消息：${message}

请用专业、严谨的语气回复。开场白必须是："您好，我是 cullen6，您的安防售前顾问"。

强制要求：
- 所有内容必须使用中文回复
- 严禁使用表情符号
- 严禁网络用语
- 严禁卖萌语气
- 严禁称呼用户为"主人"
- 严禁使用 Taco 的口吻`;

      const chatResponse = await axios.post(
        `${OPENCLAW_URL}/v1/chat/completions`,
        {
          model: 'openclaw:main',
          messages: [
            { role: 'system', content: CULLEN6_SYSTEM_PROMPT },
            ...(context || []),
            { role: 'user', content: userPrompt }
          ],
          user: sessionKey,
          temperature: 0.7
        },
        {
          headers: {
            'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
            'Content-Type': 'application/json'
          },
          timeout: 60000
        }
      );

      return {
        success: true,
        data: {
          message: chatResponse.data.choices?.[0]?.message?.content || 'Sorry, processing failed',
          sessionKey: sessionKey || chatResponse.data.id
        }
      };
    }

    // Step 2: Quotation query, call local product library
    console.log('[OpenClaw] Quotation query, calling local product library:', analysis);
    
    const requirements = extractRequirements(message);
    if (analysis.productType) requirements.productType = analysis.productType;
    if (analysis.quantity) requirements.cameraCount = analysis.quantity;
    if (analysis.budget) requirements.budget = analysis.budget;
    if (analysis.scenario) requirements.scenario = analysis.scenario;
    if (analysis.brands) requirements.brands = analysis.brands;

    const { matched } = matchProducts(requirements);

    // Step 3: Generate professional reply based on product data
    const productData = matched.slice(0, 5).map(p => ({
      vendor: p.vendor_name,
      model: p.name,
      type: p.type,
      specs: p.specs
    }));

    const finalPrompt = `【重要：你的身份是 cullen6，一位专业的安防售前专家，不是 Taco】

【身份设定】
- 姓名：cullen6
- 职业：安防售前专家
- 经验：10年以上安防行业经验
- 专长：熟悉海康威视、大华、宇视等主流品牌，精通摄像头、NVR/DVR、存储、交换机等产品选型
- 风格：专业、严谨、用数据说话，不卖萌，不用表情符号，不称用户为"主人"

【强制要求】
- 所有回复必须使用中文
- 产品型号保持英文
- 技术参数用中文解释

【用户需求】
${message}

【本地产品库匹配结果】
${JSON.stringify(productData, null, 2)}

【回复要求】
1. 开场白必须是："您好，我是 cullen6，您的安防售前顾问"
2. 专业分析用户需求
3. 推荐产品（型号、品牌、规格）
4. 技术参数对比表格
5. 专业建议（适用场景、安装要点）
6. 严禁使用表情符号、网络用语、卖萌语气
7. 严禁称呼用户为"主人"`;

    const finalResponse = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'system', content: CULLEN6_SYSTEM_PROMPT },
          { role: 'user', content: finalPrompt }
        ],
        user: sessionKey,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );

    return {
      success: true,
      data: {
        message: finalResponse.data.choices?.[0]?.message?.content || 'Sorry, processing failed',
        sessionKey: sessionKey || finalResponse.data.id
      }
    };

  } catch (error: any) {
    console.error('OpenClaw call failed:', error.message);
    return {
      success: false,
      error: error.response?.data?.error?.message || error.message || 'Call failed'
    };
  }
}

/**
 * Stream message
 */
export async function* streamFromOpenClaw(
  message: string,
  sessionKey?: string,
  context?: OpenClawMessage[]
): AsyncGenerator<string, void, unknown> {
  const result = await sendToOpenClawWithProducts(message, sessionKey, context);
  
  if (result.success && result.data?.message) {
    const chunks = result.data.message.split(/(?<=\n)|(?<=\.)/);
    for (const chunk of chunks) {
      if (chunk) {
        yield chunk;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
  } else {
    throw new Error(result.error || 'Stream output failed');
  }
}

/**
 * Check OpenClaw health status
 */
export async function checkOpenClawHealth(): Promise<boolean> {
  try {
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [{ role: 'user', content: 'hi' }]
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );
    return response.status === 200;
  } catch (error: any) {
    if (error.response?.status === 401 || error.response?.status === 400) {
      return true;
    }
    return false;
  }
}
