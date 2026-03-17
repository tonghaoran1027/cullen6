import axios from 'axios';
import { matchProductsEnhancedAsync, parseDetailedRequirements } from './enhancedProductMatcher';

const OPENCLAW_URL = process.env.OPENCLAW_URL || 'http://localhost:18789';
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN || '';

// 简单的系统提示
const SYSTEM_PROMPT = `你是cullen6安防配单助手。
规则：
1. 只能使用用户消息中提供的本地产品库数据
2. 严禁编造列表中不存在的产品型号
3. 必须准确引用产品型号（如DS-2CD3T46WDV3-I3）`;

// 构建简洁的提示
async function buildPromptWithProducts(userMessage: string): Promise<string> {
  const analysis = localNeedsAnalysis(userMessage);
  const requirements = parseDetailedRequirements(analysis);
  const { scoredProducts } = await matchProductsEnhancedAsync(requirements, {
    limit: 30,
    minScore: 0
  });
  
  // 简洁的产品列表
  const productsList = scoredProducts.map((sp, i) => {
    const p = sp.product;
    const specs = p.specs || {};
    const parts = [`${i+1}. ${p.vendor_name} ${p.name} (${p.type})`];
    if (specs.resolution || specs.max_resolution) parts.push(`分辨率:${specs.resolution || specs.max_resolution}`);
    if (specs.protection) parts.push(`防护:${specs.protection}`);
    if (specs.ir_distance || specs.ir) parts.push(`夜视:${specs.ir_distance || specs.ir}`);
    if (p.price > 0) parts.push(`价格:¥${p.price}`);
    return parts.join(' ');
  }).join('\n');
  
  return `【本地产品库】
数据库共有744个前端相机产品，根据需求"${userMessage}"匹配到${scoredProducts.length}个产品：

${productsList}

【回复要求】
1. 开场白："基于cullen6本地产品库（744个前端相机），为您匹配到${scoredProducts.length}个合适产品"
2. 推荐3-5款最匹配的产品（必须来自上述列表）
3. 用表格对比产品参数
4. 严禁推荐列表外的产品

请生成推荐回复：`;
}

// 本地需求分析
function localNeedsAnalysis(message: string): any {
  const lowerMsg = message.toLowerCase();
  const result: any = {
    productType: null, productTypes: [], quantity: null,
    brands: [], resolution: null, smartFeatures: [], scenario: null
  };
  
  if (/摄像头|相机|枪机|半球|球机|筒机|ipc/i.test(message)) {
    result.productType = '摄像头';
    result.productTypes.push('摄像头');
  }
  if (/nvr|录像机/i.test(lowerMsg)) {
    result.productType = result.productType || 'NVR';
    result.productTypes.push('NVR');
  }
  
  const countMatch = message.match(/(\d+)\s*(个|台|路|支|套)/);
  if (countMatch) result.quantity = parseInt(countMatch[1]);
  
  if (/海康|hikvision/i.test(message)) result.brands.push('海康威视');
  if (/大华|dahua/i.test(message)) result.brands.push('大华');
  
  if (/4MP|400万/i.test(message)) result.resolution = '4MP';
  else if (/2MP|200万|1080P/i.test(message)) result.resolution = '2MP';
  else if (/8MP|800万|4K/i.test(message)) result.resolution = '8MP';
  else if (/6MP|600万/i.test(message)) result.resolution = '6MP';
  
  if (/人脸/i.test(message)) result.smartFeatures.push('人脸识别');
  if (/车牌/i.test(message)) result.smartFeatures.push('车牌识别');
  
  const scenarios = ['园区', '学校', '工厂', '商场', '小区', '办公楼', '仓库', '停车场'];
  for (const scene of scenarios) {
    if (message.includes(scene)) { result.scenario = scene; break; }
  }
  
  return result;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export async function chatCompletion(options: ChatCompletionOptions): Promise<string> {
  const { messages, temperature = 0.3, maxTokens = 2000 } = options;
  const lastUserMessage = messages.filter(m => m.role === 'user').pop();
  
  // 配单查询：先本地匹配产品
  if (lastUserMessage && isQuotationQuery(lastUserMessage.content)) {
    console.log('[LLM] 配单查询，开始本地产品匹配...');
    const promptWithProducts = await buildPromptWithProducts(lastUserMessage.content);
    
    console.log('[LLM] 已构建提示，字符数:', promptWithProducts.length);
    
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: promptWithProducts }
        ],
        temperature,
        max_tokens: maxTokens
      },
      {
        headers: { 'Authorization': `Bearer ${OPENCLAW_TOKEN}`, 'Content-Type': 'application/json' },
        timeout: 60000
      }
    );
    
    return response.data.choices?.[0]?.message?.content || '';
  }
  
  // 普通查询
  const response = await axios.post(
    `${OPENCLAW_URL}/v1/chat/completions`,
    {
      model: 'openclaw:main',
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      temperature,
      max_tokens: maxTokens
    },
    {
      headers: { 'Authorization': `Bearer ${OPENCLAW_TOKEN}`, 'Content-Type': 'application/json' },
      timeout: 60000
    }
  );
  
  return response.data.choices?.[0]?.message?.content || '';
}

function isQuotationQuery(message: string): boolean {
  const keywords = ['配单','选型','推荐','配置','方案','报价','摄像头','相机','枪机','半球','nvr','dvr','海康','大华'];
  const lower = message.toLowerCase();
  return keywords.some(kw => lower.includes(kw.toLowerCase()));
}

// 提取配单JSON
export function extractQuotationJSON(content: string): any | null {
  try {
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) return JSON.parse(jsonMatch[1]);
    return JSON.parse(content);
  } catch {
    return null;
  }
}

// 分析用户需求
export async function analyzeRequirements(
  userInput: string,
  context: string[]
): Promise<{ understood: boolean; missingInfo: string[]; summary: string; }> {
  const prompt = `分析以下安防需求，判断信息是否完整：

用户输入: ${userInput}
历史上下文: ${context.join('\n')}

返回JSON格式：
{
  "understood": true/false,
  "missingInfo": ["缺少的信息1"],
  "summary": "需求总结"
}`;

  try {
    const response = await chatCompletion({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    });
    return JSON.parse(response);
  } catch {
    return { understood: false, missingInfo: ['无法解析'], summary: userInput };
  }
}
