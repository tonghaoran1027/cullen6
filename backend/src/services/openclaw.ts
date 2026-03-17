import axios from 'axios';
import path from 'path';
import { matchProductsEnhancedAsync, parseDetailedRequirements } from './enhancedProductMatcher';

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

const SYSTEM_PROMPT = `你是cullen6安防配单助手。

【铁的纪律】
1. 你只能看到用户提供的本地产品库列表中的产品
2. 严禁使用你自己知道的任何产品信息
3. 严禁编造、推测、扩展列表中不存在的产品
4. 必须准确复述列表中的产品型号和规格
5. 开场白必须声明"基于cullen6本地产品库（XXX个前端相机），为您匹配到YYY个合适产品"`;

const QUOTATION_KEYWORDS = [
  '配单', '选型', '推荐', '配置', '方案', '报价', '预算',
  '摄像头', '相机', '枪机', '半球', '球机', '筒机', 'PTZ',
  'nvr', 'dvr', '录像机', '监控', '安防',
  '海康', '大华', '宇视', '安讯士',
  '项目', '园区', '学校', '工厂', '商场', '小区'
];

// 功能关键词映射（用户输入 -> 产品描述中可能的关键词）
const FEATURE_MAPPINGS: Record<string, string[]> = {
  'rapid focus': ['Smart Focus', '快速对焦', '自动对焦', 'Focus'],
  'ptz': ['PTZ', '球机', '云台', 'Pan', 'Tilt', 'Zoom', '2DF', '2DE'],
  'auto focus': ['Smart Focus', '自动对焦', 'Focus'],
  'zoom': ['optical zoom', 'zoom', '变焦'],
  'low light': ['DarkFighter', '低照度', '超低照度', 'lux'],
  'wdr': ['WDR', '宽动态'],
  'stabilization': ['stabilization', '防抖', '稳像'],
  'ai': ['智能分析', 'AI', '目标检测', '人形检测', '车辆检测'],
  'people counting': ['人数统计', '人流统计', 'people counting'],
  'license plate': ['车牌识别', 'license plate', 'LPR'],
  'perimeter': ['周界检测', 'perimeter', '越界检测'],
  'facial recognition': ['人脸识别', 'face recognition', 'facial'],
  'thermal': ['thermal', '热成像', '红外热成像'],
  'explosion proof': ['防爆', 'explosion proof', 'EX'],
  'underwater': ['防水', 'underwater', 'IP68', 'IP69'],
  'speed dome': ['speed dome', '快球', '高速球']
};

// 本地需求分析
function localNeedsAnalysis(message: string): any {
  const lowerMsg = message.toLowerCase();
  const result: any = {
    isQuotation: false,
    productType: null,
    productTypes: [],
    quantity: null,
    brands: [],
    resolution: null,
    smartFeatures: [],
    featureKeywords: [], // 功能特性关键词
    scenario: null,
    confidence: 0.5
  };
  
  const isQuotation = QUOTATION_KEYWORDS.some(kw => lowerMsg.includes(kw.toLowerCase()));
  if (!isQuotation) return result;
  result.isQuotation = true;
  
  // 检测产品类型
  if (/摄像头|相机|枪机|半球|球机|筒机|ipc/i.test(message)) {
    result.productType = '摄像头';
    result.productTypes.push('摄像头');
  }
  if (/ptz|球机|云台|speed dome/i.test(lowerMsg)) {
    result.productType = 'PTZ';
    result.productTypes.push('PTZ');
  }
  if (/nvr|录像机/i.test(lowerMsg)) {
    result.productType = result.productType || 'NVR';
    result.productTypes.push('NVR');
  }
  if (/dvr/i.test(lowerMsg)) {
    result.productTypes.push('DVR');
  }
  
  // 检测数量
  const countMatch = message.match(/(\d+)\s*(个|台|路|支|套)/);
  if (countMatch) result.quantity = parseInt(countMatch[1]);
  
  // 检测品牌
  if (/海康|hikvision/i.test(message)) result.brands.push('海康威视');
  if (/大华|dahua/i.test(message)) result.brands.push('大华');
  
  // 检测分辨率
  if (/4MP|400万/i.test(message)) result.resolution = '4MP';
  else if (/2MP|200万|1080P/i.test(message)) result.resolution = '2MP';
  else if (/8MP|800万|4K/i.test(message)) result.resolution = '8MP';
  else if (/6MP|600万/i.test(message)) result.resolution = '6MP';
  
  // 检测智能功能
  if (/人脸/i.test(message)) result.smartFeatures.push('人脸识别');
  if (/车牌/i.test(message)) result.smartFeatures.push('车牌识别');
  if (/周界|越界/i.test(message)) result.smartFeatures.push('周界检测');
  if (/人形/i.test(message)) result.smartFeatures.push('人形检测');
  
  // 检测功能特性关键词（使用映射表）
  for (const [feature, keywords] of Object.entries(FEATURE_MAPPINGS)) {
    if (lowerMsg.includes(feature.toLowerCase())) {
      result.featureKeywords.push({ feature, keywords });
    }
  }
  
  // 检测场景
  const scenarios = ['园区', '学校', '工厂', '商场', '小区', '办公楼', '仓库', '停车场'];
  for (const scene of scenarios) {
    if (message.includes(scene)) { result.scenario = scene; break; }
  }
  
  // 计算置信度
  let score = 0.5;
  if (result.productType) score += 0.2;
  if (result.quantity) score += 0.1;
  if (result.resolution) score += 0.1;
  if (result.brands.length > 0) score += 0.1;
  if (result.featureKeywords.length > 0) score += 0.1;
  result.confidence = Math.min(0.95, score);
  
  return result;
}

// 获取产品库总数
async function getProductCount(): Promise<number> {
  const sqlite3 = require('sqlite3');
  const { open } = require('sqlite');
  
  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/cullen6.db');
  
  try {
    const db = await open({
      filename: dbPath,
      driver: sqlite3.Database
    });
    
    const result = await db.get('SELECT COUNT(*) as count FROM products');
    await db.close();
    return result?.count || 0;
  } catch (e) {
    console.error('[getProductCount] 获取产品数量失败:', e);
    return 0;
  }
}

// 从数据库搜索包含特定功能的产品
async function searchProductsByFeature(keywords: string[], resolution?: string): Promise<any[]> {
  const sqlite3 = require('sqlite3');
  const { open } = require('sqlite');
  
  const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/cullen6.db');
  
  console.log('[Search] 使用数据库:', dbPath);
  console.log('[Search] 搜索关键词:', keywords);
  
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });
  
  // 构建SQL查询，搜索description和specs中包含关键词的产品
  const conditions = keywords.map(kw => `(description LIKE '%${kw}%' OR specs LIKE '%${kw}%')`).join(' OR ');
  
  // 先尝试带分辨率条件的搜索
  let sql: string;
  if (resolution) {
    // 尝试从specs或description中匹配分辨率
    sql = `
      SELECT model, subcategory, specs, description, price 
      FROM products 
      WHERE (${conditions}) AND (specs LIKE '%${resolution}%' OR description LIKE '%${resolution}%')
      LIMIT 30
    `;
  } else {
    sql = `
      SELECT model, subcategory, specs, description, price 
      FROM products 
      WHERE (${conditions})
      LIMIT 30
    `;
  }
  
  try {
    console.log('[Search] SQL:', sql.substring(0, 250));
    let products = await db.all(sql);
    console.log('[Search] 找到', products.length, '个产品');
    
    // 如果带分辨率条件没找到，尝试不带分辨率条件
    if (products.length === 0 && resolution) {
      console.log('[Search] 带分辨率条件未找到，尝试仅按功能搜索...');
      sql = `
        SELECT model, subcategory, specs, description, price 
        FROM products 
        WHERE (${conditions})
        LIMIT 30
      `;
      products = await db.all(sql);
      console.log('[Search] 仅功能搜索找到', products.length, '个产品');
    }
    
    await db.close();
    return products.map((p: any) => ({
      ...p,
      specs: p.specs ? JSON.parse(p.specs) : {},
      matchScore: 80 // 功能匹配给高分
    }));
  } catch (e) {
    console.error('[Search] 功能搜索失败:', e);
    await db.close().catch(() => {});
    return [];
  }
}

// 构建强制提示词
async function buildMatchingPrompt(userMessage: string): Promise<{ prompt: string; productCount: number }> {
  const analysis = localNeedsAnalysis(userMessage);
  
  let matchedProducts: any[] = [];
  
  // 如果有功能关键词，优先使用数据库搜索
  if (analysis.featureKeywords.length > 0) {
    console.log('[OpenClaw] 检测到功能关键词:', analysis.featureKeywords.map((f: any) => f.feature).join(', '));
    
    // 收集所有相关关键词
    const allKeywords = analysis.featureKeywords.flatMap((f: any) => f.keywords);
    
    // 搜索数据库
    const dbResults = await searchProductsByFeature(allKeywords, analysis.resolution);
    
    if (dbResults.length > 0) {
      console.log('[OpenClaw] 功能搜索找到', dbResults.length, '个产品');
      matchedProducts = dbResults;
    }
  }
  
  // 如果没有功能搜索结果，使用常规匹配
  if (matchedProducts.length === 0) {
    const requirements = parseDetailedRequirements(analysis);
    const { scoredProducts } = await matchProductsEnhancedAsync(requirements, {
      limit: 30,
      minScore: 0
    });
    matchedProducts = scoredProducts.map((sp: any) => ({
      model: sp.product.name,
      subcategory: sp.product.type,
      specs: sp.product.specs,
      price: sp.product.price,
      matchScore: sp.score
    }));
  }
  
  // 构建产品列表（包含description关键信息）
  const productsList = matchedProducts.map((p: any, i: number) => {
    const parts = [`${i+1}. ${p.model} (${p.subcategory})`];
    const specs = p.specs || {};
    
    // 从specs获取信息
    if (specs.resolution || specs.max_resolution) {
      parts.push(`分辨率:${specs.resolution || specs.max_resolution}`);
    }
    if (specs.protection) parts.push(`防护:${specs.protection}`);
    if (specs.ir_distance || specs.ir) {
      parts.push(`夜视:${specs.ir_distance || specs.ir}`);
    }
    if (p.price > 0) parts.push(`价格:¥${p.price}`);
    
    // 从description提取关键信息（分辨率、变焦、功能等）
    const desc = (p.description || '').toLowerCase();
    if (desc.includes('4mp')) parts.push('4MP');
    if (desc.includes('8mp')) parts.push('8MP');
    if (desc.includes('smart focus')) parts.push('SmartFocus');
    if (desc.includes('optical zoom') || desc.includes('x optical')) {
      const zoomMatch = p.description.match(/(\d+)x\s*optical/i);
      if (zoomMatch) parts.push(`${zoomMatch[1]}倍变焦`);
    }
    if (desc.includes('ptz') || desc.includes('pan')) parts.push('PTZ');
    
    return parts.join(' ');
  }).join('\n');
  
  // 如果有功能需求，特别说明
  const featureNote = analysis.featureKeywords.length > 0 
    ? `【功能需求】用户要求：${analysis.featureKeywords.map((f: any) => f.feature).join(', ')}\n` 
    : '';
  
  // 获取产品库总数
  const totalProducts = await getProductCount();
  
  const prompt = `【本地产品库信息】
- 产品库总数：${totalProducts}个前端相机
- 匹配到的数量：${matchedProducts.length}个产品
- 产品品牌：全部为海康威视

${featureNote}【匹配到的产品列表】
${productsList}

【用户需求】
${userMessage}

【强制要求】
1. 开场白必须写："基于cullen6本地产品库（${totalProducts}个前端相机），为您匹配到${matchedProducts.length}个合适产品"
2. 从上述列表中选择最匹配的3-5款详细介绍
3. 必须准确使用列表中的产品型号
4. 如果匹配结果少于预期，如实告知用户当前产品库的情况
5. 严禁编造列表中不存在的产品

请生成回复：`;

  return { prompt, productCount: matchedProducts.length };
}

/**
 * 发送消息到 OpenClaw
 */
export async function sendToOpenClawWithProducts(
  message: string,
  sessionKey?: string,
  context?: OpenClawMessage[]
): Promise<OpenClawResponse> {
  const startTime = Date.now();
  console.log('[OpenClaw] 收到用户消息:', message.substring(0, 50) + '...');
  
  try {
    // Step 1: 本地需求分析
    console.log('[OpenClaw] 开始本地需求分析...');
    const analysis = localNeedsAnalysis(message);
    console.log('[OpenClaw] 本地分析结果:', JSON.stringify(analysis, null, 2));
    console.log(`[OpenClaw] 本地分析耗时: ${Date.now() - startTime}ms`);
    
    // 如果不是配单查询，直接走通用回复
    if (!analysis.isQuotation) {
      console.log('[OpenClaw] 非配单查询');
      return {
        success: true,
        data: {
          message: `您好，我是 cullen6 安防专家。\n\n您的咨询"${message.substring(0, 30)}..."不是配单需求。\n\n如需产品配单，请描述具体需求，例如：\n- "帮我配10个4MP摄像头，园区用"\n- "推荐一款支持人脸识别的枪机"`,
          sessionKey: sessionKey || `local-${Date.now()}`
        }
      };
    }
    
    // Step 2: 构建强制提示词
    console.log('[OpenClaw] 构建强制提示词...');
    const { prompt, productCount } = await buildMatchingPrompt(message);
    console.log(`[OpenClaw] 提示词字符数: ${prompt.length}, 匹配产品数: ${productCount}`);
    
    // Step 3: 调用OpenClaw
    console.log('[OpenClaw] 调用OpenClaw...');
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt }
        ],
        user: sessionKey,
        temperature: 0.3,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    
    const reply = response.data.choices?.[0]?.message?.content || '';
    console.log(`[OpenClaw] 总耗时: ${Date.now() - startTime}ms`);
    
    return {
      success: true,
      data: {
        message: reply,
        sessionKey: sessionKey || response.data.id
      }
    };
    
  } catch (error: any) {
    console.error('[OpenClaw] 调用失败:', error.message);
    return {
      success: true,
      data: {
        message: `您好，我是 cullen6 安防专家。\n\n处理您的请求时遇到问题。\n\n本地产品库共有744个前端相机，请稍后重试或直接浏览产品库。`,
        sessionKey: sessionKey || `local-${Date.now()}`
      }
    };
  }
}

/**
 * 流式发送消息
 */
export async function* streamFromOpenClaw(
  message: string,
  sessionKey?: string,
  context?: OpenClawMessage[]
): AsyncGenerator<string, void, unknown> {
  const result = await sendToOpenClawWithProducts(message, sessionKey, context);
  
  if (result.success && result.data?.message) {
    const sentences = result.data.message.split(/(?<=[。！？.!?]\s*)/);
    for (const sentence of sentences) {
      if (sentence.trim()) {
        yield sentence;
        await new Promise(resolve => setTimeout(resolve, 30));
      }
    }
  } else {
    throw new Error(result.error || '流式输出失败');
  }
}

/**
 * 检查 OpenClaw 健康状态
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
        timeout: 5000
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
