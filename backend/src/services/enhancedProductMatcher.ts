import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';

// 产品库路径（作为备用）
const PRODUCTS_FILE = '/app/products/products.json';

// 数据库路径
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/cullen6.db');

interface Product {
  id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  type: string;
  specs: Record<string, unknown>;
  price: number;
  warranty: string;
  source?: string;
  created_at: string;
  updated_at?: string;
}

// 详细需求接口
export interface DetailedRequirements {
  // 基础信息
  productType?: string;
  productTypes?: string[]; // 可能多种类型（摄像头+NVR）
  
  // 数量和预算
  cameraCount?: number;
  totalCount?: number;
  budget?: number;
  budgetPerUnit?: number;
  
  // 品牌偏好
  brands?: string[];
  brandPriority?: 'strict' | 'prefer' | 'any'; // 严格/优先/任意
  
  // 技术规格要求
  specs?: {
    resolution?: string;        // 分辨率: 2MP, 4MP, 8MP
    frameRate?: number;         // 帧率: 25, 30, 60
    nightVision?: number;       // 夜视距离（米）
    protection?: string;        // 防护等级: IP67, IP66
    focalLength?: string;       // 焦距: 2.8mm, 4mm
    fieldOfView?: number;       // 视场角
    storage?: number;           // 存储容量（TB）
    channels?: number;          // 通道数
    poe?: boolean;              // 是否POE供电
    audio?: boolean;            // 是否音频
    smartFeatures?: string[];   // 智能功能: 人形检测, 车牌识别
  };
  
  // 应用场景
  scenario?: string;
  scenarios?: string[];
  indoorOutdoor?: 'indoor' | 'outdoor' | 'both';
  environment?: string[]; // 防爆, 防腐蚀, 高温, 低温
  
  // 特殊要求
  specialRequirements?: string[];
  
  // 置信度
  confidence: number;
}

// 产品评分结果
interface ScoredProduct {
  product: Product;
  score: number;
  matchDetails: {
    typeMatch: boolean;
    brandMatch: boolean;
    budgetMatch: boolean;
    specMatches: { spec: string; required: any; actual: any; score: number }[];
    scenarioMatch: boolean;
  };
  reason: string;
}

// 缓存
let productsCache: Product[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000;
let dbInstance: Database<sqlite3.Database, sqlite3.Statement> | null = null;

// 初始化数据库连接
async function getDatabase(): Promise<Database<sqlite3.Database, sqlite3.Statement>> {
  if (!dbInstance) {
    dbInstance = await open({
      filename: DB_PATH,
      driver: sqlite3.Database
    });
  }
  return dbInstance;
}

// 从数据库加载产品（优化版，限制字段和超时）
async function loadProductsFromDB(): Promise<Product[]> {
  try {
    const db = await getDatabase();
    // 只选择需要的字段，减少数据传输
    const rows = await db.all(`
      SELECT id, model, brand, category, subcategory, specs, price, created_at, updated_at 
      FROM products 
      WHERE category = '前端采集'
      LIMIT 1000
    `);
    
    return rows.map((row: any) => ({
      id: row.id,
      vendor_id: 1,
      vendor_name: row.brand,
      name: row.model,
      type: row.subcategory || row.category,
      specs: row.specs ? JSON.parse(row.specs) : {},
      price: row.price || 0,
      warranty: '3年',
      source: 'database',
      created_at: row.created_at,
      updated_at: row.updated_at
    }));
  } catch (error) {
    console.error('从数据库加载产品失败:', error);
    return [];
  }
}

// 从JSON文件加载产品（备用）
function loadProductsFromFile(): Product[] {
  try {
    // 首先尝试从 backend/data/products.json 加载
    const localProductsFile = path.join(__dirname, '../../data/products.json');
    let targetFile = PRODUCTS_FILE;
    
    if (fs.existsSync(localProductsFile)) {
      targetFile = localProductsFile;
    }
    
    if (!fs.existsSync(targetFile)) {
      console.error('产品库文件不存在:', targetFile);
      return [];
    }
    
    const data = fs.readFileSync(targetFile, 'utf8');
    return JSON.parse(data) as Product[];
  } catch (error) {
    console.error('加载产品库文件失败:', error);
    return [];
  }
}

// 加载产品（优先从数据库，备选从文件）
export async function loadProductsAsync(): Promise<Product[]> {
  const now = Date.now();
  if (productsCache && (now - cacheTimestamp) < CACHE_TTL) {
    return productsCache;
  }
  
  // 首先尝试从数据库加载
  const dbProducts = await loadProductsFromDB();
  
  if (dbProducts.length > 0) {
    console.log(`[ProductMatcher] 从数据库加载 ${dbProducts.length} 个产品`);
    productsCache = dbProducts;
    cacheTimestamp = now;
    return dbProducts;
  }
  
  // 数据库没有数据，从文件加载
  console.log('[ProductMatcher] 数据库为空，尝试从文件加载产品');
  const fileProducts = loadProductsFromFile();
  
  if (fileProducts.length > 0) {
    console.log(`[ProductMatcher] 从文件加载 ${fileProducts.length} 个产品`);
    productsCache = fileProducts;
    cacheTimestamp = now;
    return fileProducts;
  }
  
  console.error('[ProductMatcher] 无法加载任何产品数据');
  return [];
}

// 同步版本（保持向后兼容，但建议使用异步版本）
export function loadProducts(): Product[] {
  const now = Date.now();
  if (productsCache && (now - cacheTimestamp) < CACHE_TTL) {
    return productsCache;
  }
  
  // 同步版本只能从文件加载
  const products = loadProductsFromFile();
  productsCache = products;
  cacheTimestamp = now;
  return products;
}

// 清除缓存
export function clearProductsCache(): void {
  productsCache = null;
  cacheTimestamp = 0;
}

/**
 * 使用AI分析提取详细需求
 */
export function parseDetailedRequirements(aiAnalysis: any): DetailedRequirements {
  const requirements: DetailedRequirements = {
    confidence: aiAnalysis.confidence || 0.5
  };
  
  // 产品类型（支持多种）
  if (aiAnalysis.productType) {
    requirements.productType = aiAnalysis.productType;
  }
  if (aiAnalysis.productTypes && Array.isArray(aiAnalysis.productTypes)) {
    requirements.productTypes = aiAnalysis.productTypes;
  }
  
  // 数量和预算
  if (aiAnalysis.quantity || aiAnalysis.cameraCount) {
    requirements.cameraCount = aiAnalysis.quantity || aiAnalysis.cameraCount;
  }
  if (aiAnalysis.budget && typeof aiAnalysis.budget === 'number') {
    requirements.budget = aiAnalysis.budget;
    const budget = requirements.budget;
    if (budget && requirements.cameraCount && requirements.cameraCount > 0) {
      requirements.budgetPerUnit = budget / requirements.cameraCount;
    }
  }
  
  // 品牌
  if (aiAnalysis.brands && Array.isArray(aiAnalysis.brands)) {
    requirements.brands = aiAnalysis.brands;
  }
  requirements.brandPriority = aiAnalysis.brandPriority || 'prefer';
  
  // 技术规格
  requirements.specs = {};
  if (aiAnalysis.resolution || aiAnalysis.specs?.resolution) {
    requirements.specs.resolution = aiAnalysis.resolution || aiAnalysis.specs?.resolution;
  }
  if (aiAnalysis.nightVision || aiAnalysis.specs?.nightVision) {
    const nv = aiAnalysis.nightVision || aiAnalysis.specs?.nightVision;
    requirements.specs.nightVision = typeof nv === 'string' ? parseInt(nv) : nv;
  }
  if (aiAnalysis.protection || aiAnalysis.specs?.protection) {
    requirements.specs.protection = aiAnalysis.protection || aiAnalysis.specs?.protection;
  }
  if (aiAnalysis.frameRate || aiAnalysis.specs?.frameRate) {
    requirements.specs.frameRate = aiAnalysis.frameRate || aiAnalysis.specs?.frameRate;
  }
  if (aiAnalysis.channels || aiAnalysis.specs?.channels) {
    requirements.specs.channels = aiAnalysis.channels || aiAnalysis.specs?.channels;
  }
  if (aiAnalysis.poe !== undefined || aiAnalysis.specs?.poe !== undefined) {
    requirements.specs.poe = aiAnalysis.poe ?? aiAnalysis.specs?.poe;
  }
  if (aiAnalysis.smartFeatures || aiAnalysis.specs?.smartFeatures) {
    requirements.specs.smartFeatures = aiAnalysis.smartFeatures || aiAnalysis.specs?.smartFeatures;
  }
  
  // 场景
  if (aiAnalysis.scenario) {
    requirements.scenario = aiAnalysis.scenario;
  }
  if (aiAnalysis.scenarios && Array.isArray(aiAnalysis.scenarios)) {
    requirements.scenarios = aiAnalysis.scenarios;
  }
  requirements.indoorOutdoor = aiAnalysis.indoorOutdoor;
  
  // 特殊要求
  if (aiAnalysis.specialRequirements && Array.isArray(aiAnalysis.specialRequirements)) {
    requirements.specialRequirements = aiAnalysis.specialRequirements;
  }
  
  return requirements;
}

/**
 * 计算产品与需求的匹配分数
 */
function calculateProductScore(product: Product, requirements: DetailedRequirements): ScoredProduct {
  let totalScore = 0;
  const matchDetails = {
    typeMatch: false,
    brandMatch: false,
    budgetMatch: false,
    specMatches: [] as { spec: string; required: any; actual: any; score: number }[],
    scenarioMatch: false
  };
  
  const reasons: string[] = [];
  
  // 1. 类型匹配 (权重: 30%)
  const productTypes = requirements.productTypes || (requirements.productType ? [requirements.productType] : []);
  if (productTypes.length > 0) {
    // 摄像头类别映射
    const CAMERA_TYPES = ['枪机', '半球', '筒机', '全景相机', '球机'];
    
    const typeMatch = productTypes.some(type => {
      const typeLower = type.toLowerCase();
      const pTypeLower = product.type.toLowerCase();
      const pNameLower = product.name.toLowerCase();
      
      // 精确匹配
      if (pTypeLower === typeLower || pNameLower.includes(typeLower)) return true;
      
      // 摄像头通用匹配
      const isCameraRequest = CAMERA_TYPES.some(t => typeLower.includes(t)) || 
                              typeLower.includes('camera') || 
                              typeLower.includes('ipc') ||
                              typeLower.includes('摄像头');
      if (isCameraRequest && CAMERA_TYPES.some(t => pTypeLower.includes(t) || pNameLower.includes(t))) {
        return true;
      }
      
      return false;
    });
    
    if (typeMatch) {
      totalScore += 30;
      matchDetails.typeMatch = true;
      reasons.push(`类型匹配: ${product.type}`);
    }
  } else {
    // 没有指定类型，给部分分数
    totalScore += 15;
  }
  
  // 2. 品牌匹配 (权重: 15%)
  if (requirements.brands && requirements.brands.length > 0) {
    const brandMatch = requirements.brands.some(brand => 
      product.vendor_name.includes(brand)
    );
    if (brandMatch) {
      if (requirements.brandPriority === 'strict') {
        totalScore += 15;
      } else if (requirements.brandPriority === 'prefer') {
        totalScore += 10;
      } else {
        totalScore += 5;
      }
      matchDetails.brandMatch = true;
      reasons.push(`品牌匹配: ${product.vendor_name}`);
    } else if (requirements.brandPriority === 'strict') {
      // 严格模式，不匹配的品牌大幅扣分
      totalScore -= 20;
    }
  } else {
    // 没有品牌偏好，给部分分数
    totalScore += 8;
  }
  
  // 3. 预算匹配 (权重: 20%)
  if (requirements.budgetPerUnit && requirements.budgetPerUnit > 0 && product.price > 0) {
    const budgetRatio = product.price / requirements.budgetPerUnit;
    if (budgetRatio >= 0.5 && budgetRatio <= 1.2) {
      // 价格在预算范围内
      totalScore += 20;
      matchDetails.budgetMatch = true;
      reasons.push(`价格合适: ¥${product.price}`);
    } else if (budgetRatio < 0.5) {
      // 价格偏低，可能性能不足
      totalScore += 5;
      reasons.push(`价格偏低: ¥${product.price}`);
    } else if (budgetRatio <= 1.5) {
      // 略超预算
      totalScore += 10;
      reasons.push(`略超预算: ¥${product.price}`);
    } else {
      // 远超预算
      totalScore -= 10;
      reasons.push(`超出预算: ¥${product.price}`);
    }
  } else {
    // 没有预算限制，给部分分数
    totalScore += 10;
  }
  
  // 4. 规格匹配 (权重: 25%)
  if (requirements.specs) {
    let specScore = 0;
    let specCount = 0;
    
    // 分辨率匹配
    if (requirements.specs.resolution) {
      specCount++;
      const productResolution = extractResolution(product.specs);
      if (productResolution) {
        const reqMP = parseResolution(requirements.specs.resolution);
        const prodMP = parseResolution(productResolution);
        if (prodMP >= reqMP) {
          specScore += 1;
          matchDetails.specMatches.push({
            spec: '分辨率',
            required: requirements.specs.resolution,
            actual: productResolution,
            score: 1
          });
          reasons.push(`分辨率满足: ${productResolution}`);
        } else {
          matchDetails.specMatches.push({
            spec: '分辨率',
            required: requirements.specs.resolution,
            actual: productResolution,
            score: 0.5
          });
        }
      }
    }
    
    // 夜视距离匹配
    if (requirements.specs.nightVision) {
      specCount++;
      const productNightVision = extractNightVision(product.specs);
      if (productNightVision > 0) {
        if (productNightVision >= requirements.specs.nightVision) {
          specScore += 1;
          matchDetails.specMatches.push({
            spec: '夜视距离',
            required: `${requirements.specs.nightVision}米`,
            actual: `${productNightVision}米`,
            score: 1
          });
          reasons.push(`夜视满足: ${productNightVision}米`);
        } else {
          const ratio = productNightVision / requirements.specs.nightVision;
          specScore += ratio * 0.5;
          matchDetails.specMatches.push({
            spec: '夜视距离',
            required: `${requirements.specs.nightVision}米`,
            actual: `${productNightVision}米`,
            score: ratio * 0.5
          });
        }
      }
    }
    
    // 防护等级匹配
    if (requirements.specs.protection) {
      specCount++;
      const productProtection = extractProtection(product.specs);
      if (productProtection) {
        const reqLevel = parseProtectionLevel(requirements.specs.protection);
        const prodLevel = parseProtectionLevel(productProtection);
        if (prodLevel >= reqLevel) {
          specScore += 1;
          matchDetails.specMatches.push({
            spec: '防护等级',
            required: requirements.specs.protection,
            actual: productProtection,
            score: 1
          });
          reasons.push(`防护满足: ${productProtection}`);
        } else {
          matchDetails.specMatches.push({
            spec: '防护等级',
            required: requirements.specs.protection,
            actual: productProtection,
            score: 0
          });
        }
      }
    }
    
    if (specCount > 0) {
      totalScore += (specScore / specCount) * 25;
    } else {
      totalScore += 12; // 没有规格要求，给部分分数
    }
  } else {
    totalScore += 12;
  }
  
  // 5. 场景匹配 (权重: 10%)
  if (requirements.scenario || (requirements.scenarios && requirements.scenarios.length > 0)) {
    const scenarios = requirements.scenarios || [requirements.scenario!];
    // 根据产品名称和规格推断适用场景
    const suitableScenarios = inferSuitableScenarios(product);
    const scenarioOverlap = scenarios.some(s => suitableScenarios.includes(s));
    if (scenarioOverlap) {
      totalScore += 10;
      matchDetails.scenarioMatch = true;
      reasons.push(`场景适配: ${suitableScenarios.join(', ')}`);
    } else {
      totalScore += 3; // 部分分数
    }
  } else {
    totalScore += 5;
  }
  
  return {
    product,
    score: Math.max(0, Math.min(100, totalScore)),
    matchDetails,
    reason: reasons.join('; ') || '基础匹配'
  };
}

/**
 * 增强版产品匹配（异步版本）
 */
export async function matchProductsEnhancedAsync(
  requirements: DetailedRequirements,
  options?: {
    limit?: number;
    minScore?: number;
  }
): Promise<{
  matched: Product[];
  scoredProducts: ScoredProduct[];
  recommendation: string;
}> {
  const products = await loadProductsAsync();
  const limit = options?.limit || 5;
  const minScore = options?.minScore || 20;
  
  if (products.length === 0) {
    return {
      matched: [],
      scoredProducts: [],
      recommendation: '抱歉，本地产品库暂时无法访问。'
    };
  }
  
  console.log(`[ProductMatcher] 开始匹配，产品库共 ${products.length} 个产品`);
  
  // 计算所有产品的匹配分数
  const scoredProducts = products
    .map(p => calculateProductScore(p, requirements))
    .filter(sp => sp.score >= minScore)
    .sort((a, b) => b.score - a.score);
  
  // 取前N个
  const topProducts = scoredProducts.slice(0, limit);
  
  console.log(`[ProductMatcher] 匹配完成，找到 ${topProducts.length} 个匹配产品`);
  
  // 生成推荐文案
  let recommendation = '';
  if (topProducts.length > 0) {
    const reqType = requirements.productType || requirements.productTypes?.[0] || '产品';
    recommendation = `根据您的需求分析，我为您精选了以下${reqType}推荐方案：\n\n`;
    
    // 按分数分级
    const excellent = topProducts.filter(p => p.score >= 80);
    const good = topProducts.filter(p => p.score >= 60 && p.score < 80);
    const acceptable = topProducts.filter(p => p.score < 60);
    
    if (excellent.length > 0) {
      recommendation += `【最佳匹配】\n`;
      excellent.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    if (good.length > 0) {
      recommendation += `【推荐选择】\n`;
      good.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    if (acceptable.length > 0) {
      recommendation += `【备选方案】\n`;
      acceptable.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    // 添加总体建议
    recommendation += generateOverallAdvice(topProducts[0], requirements);
  } else {
    recommendation = '抱歉，根据您的具体需求，本地产品库中暂无完全匹配的产品。建议：\n';
    recommendation += '1. 放宽品牌限制，尝试其他优质品牌\n';
    recommendation += '2. 适当调整预算范围\n';
    recommendation += '3. 告诉我更多技术细节，我可以推荐最接近的方案\n';
  }
  
  return {
    matched: topProducts.map(sp => sp.product),
    scoredProducts: topProducts,
    recommendation
  };
}

/**
 * 增强版产品匹配（同步版本，保持向后兼容）
 */
export function matchProductsEnhanced(
  requirements: DetailedRequirements,
  options?: {
    limit?: number;
    minScore?: number;
  }
): {
  matched: Product[];
  scoredProducts: ScoredProduct[];
  recommendation: string;
} {
  const products = loadProducts();
  const limit = options?.limit || 5;
  const minScore = options?.minScore || 20;
  
  if (products.length === 0) {
    return {
      matched: [],
      scoredProducts: [],
      recommendation: '抱歉，本地产品库暂时无法访问。'
    };
  }
  
  // 计算所有产品的匹配分数
  const scoredProducts = products
    .map(p => calculateProductScore(p, requirements))
    .filter(sp => sp.score >= minScore)
    .sort((a, b) => b.score - a.score);
  
  // 取前N个
  const topProducts = scoredProducts.slice(0, limit);
  
  // 生成推荐文案
  let recommendation = '';
  if (topProducts.length > 0) {
    const reqType = requirements.productType || requirements.productTypes?.[0] || '产品';
    recommendation = `根据您的需求分析，我为您精选了以下${reqType}推荐方案：\n\n`;
    
    // 按分数分级
    const excellent = topProducts.filter(p => p.score >= 80);
    const good = topProducts.filter(p => p.score >= 60 && p.score < 80);
    const acceptable = topProducts.filter(p => p.score < 60);
    
    if (excellent.length > 0) {
      recommendation += `【最佳匹配】\n`;
      excellent.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    if (good.length > 0) {
      recommendation += `【推荐选择】\n`;
      good.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    if (acceptable.length > 0) {
      recommendation += `【备选方案】\n`;
      acceptable.forEach((sp, i) => {
        recommendation += formatProductRecommendation(sp, i + 1);
      });
      recommendation += `\n`;
    }
    
    // 添加总体建议
    recommendation += generateOverallAdvice(topProducts[0], requirements);
  } else {
    recommendation = '抱歉，根据您的具体需求，本地产品库中暂无完全匹配的产品。建议：\n';
    recommendation += '1. 放宽品牌限制，尝试其他优质品牌\n';
    recommendation += '2. 适当调整预算范围\n';
    recommendation += '3. 告诉我更多技术细节，我可以推荐最接近的方案\n';
  }
  
  return {
    matched: topProducts.map(sp => sp.product),
    scoredProducts: topProducts,
    recommendation
  };
}

// 辅助函数：格式化产品推荐
function formatProductRecommendation(scoredProduct: ScoredProduct, index: number): string {
  const p = scoredProduct.product;
  let text = `${index}. **${p.vendor_name} ${p.name}** (匹配度: ${scoredProduct.score.toFixed(0)}%)\n`;
  text += `   - 类型：${p.type}\n`;
  if (p.price > 0) {
    text += `   - 价格：¥${p.price}\n`;
  }
  if (p.specs && Object.keys(p.specs).length > 0) {
    const specTexts = Object.entries(p.specs)
      .filter(([k]) => k !== '描述' && k !== '来源工作表')
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${v}`);
    if (specTexts.length > 0) {
      text += `   - 规格：${specTexts.join(', ')}\n`;
    }
  }
  if (scoredProduct.reason) {
    text += `   - 推荐理由：${scoredProduct.reason.split(';')[0]}\n`;
  }
  text += `\n`;
  return text;
}

// 辅助函数：生成总体建议
function generateOverallAdvice(bestMatch: ScoredProduct, requirements: DetailedRequirements): string {
  let advice = '**💡 专业建议**\n\n';
  
  if (bestMatch.score >= 80) {
    advice += `✅ 推荐方案：${bestMatch.product.vendor_name} ${bestMatch.product.name}\n`;
    advice += `   匹配度高达 ${bestMatch.score.toFixed(0)}%，完全满足您的技术要求。\n\n`;
  } else if (bestMatch.score >= 60) {
    advice += `⚠️ 该方案匹配度为 ${bestMatch.score.toFixed(0)}%，基本满足需求。`;
    advice += `如预算允许，建议考虑更高配置的产品以获得更好效果。\n\n`;
  } else {
    advice += `⚠️ 当前产品库中暂无完美匹配的产品。`;
    advice += `建议放宽部分非关键要求，或联系我获取定制方案。\n\n`;
  }
  
  if (requirements.cameraCount && bestMatch.product.price > 0) {
    const totalCost = bestMatch.product.price * requirements.cameraCount;
    advice += `💰 **预算估算**：${requirements.cameraCount}台 × ¥${bestMatch.product.price} = **¥${totalCost.toLocaleString()}**\n\n`;
  }
  
  advice += '如需调整方案或有其他问题，请随时告诉我！';
  
  return advice;
}

// 辅助函数：从规格中提取分辨率
function extractResolution(specs: Record<string, unknown>): string | null {
  // 直接查找分辨率字段
  if (specs['分辨率']) {
    return String(specs['分辨率']);
  }
  if (specs['max_resolution']) {
    return String(specs['max_resolution']);
  }
  if (specs['resolution']) {
    return String(specs['resolution']);
  }
  // 从其他字段推断
  const desc = specs['描述'] || specs['description'] || '';
  const match = String(desc).match(/(\d+MP|[48]K)/i);
  return match ? match[1] : null;
}

// 辅助函数：解析分辨率为百万像素
function parseResolution(resolution: string): number {
  const mpMatch = resolution.match(/(\d+)MP/i);
  if (mpMatch) {
    return parseInt(mpMatch[1]);
  }
  if (resolution.includes('4K') || resolution.includes('8MP')) {
    return 8;
  }
  if (resolution.includes('2K') || resolution.includes('4MP')) {
    return 4;
  }
  if (resolution.includes('1080P') || resolution.includes('2MP')) {
    return 2;
  }
  return 0;
}

// 辅助函数：从规格中提取夜视距离
function extractNightVision(specs: Record<string, unknown>): number {
  if (specs['夜视']) {
    const match = String(specs['夜视']).match(/(\d+)/);
    if (match) return parseInt(match[1]);
  }
  if (specs['ir_distance']) {
    const match = String(specs['ir_distance']).match(/(\d+)/);
    if (match) return parseInt(match[1]);
  }
  if (specs['ir']) {
    const match = String(specs['ir']).match(/(\d+)/);
    if (match) return parseInt(match[1]);
  }
  const desc = specs['描述'] || specs['description'] || '';
  const match = String(desc).match(/IR\s*range[：:]?\s*(\d+)\s*m/i);
  if (match) return parseInt(match[1]);
  return 0;
}

// 辅助函数：从规格中提取防护等级
function extractProtection(specs: Record<string, unknown>): string | null {
  if (specs['防护']) {
    return String(specs['防护']);
  }
  if (specs['protection']) {
    return String(specs['protection']);
  }
  const desc = specs['描述'] || specs['description'] || '';
  const match = String(desc).match(/IP\s*(\d+)/i);
  return match ? `IP${match[1]}` : null;
}

// 辅助函数：解析防护等级
function parseProtectionLevel(protection: string): number {
  const match = protection.match(/IP(\d+)/i);
  return match ? parseInt(match[1]) : 0;
}

// 辅助函数：推断产品适用场景
function inferSuitableScenarios(product: Product): string[] {
  const scenarios: string[] = [];
  const text = `${product.name} ${JSON.stringify(product.specs)}`.toLowerCase();
  
  // 根据规格推断
  if (text.includes('ip67') || text.includes('ip66') || text.includes('outdoor')) {
    scenarios.push('室外', '园区', '工厂', '停车场');
  }
  if (text.includes('ip52') || text.includes('ip54') || text.includes('indoor')) {
    scenarios.push('室内', '办公楼', '商场');
  }
  if (text.includes('explosion') || text.includes('防爆')) {
    scenarios.push('防爆场景', '化工厂');
  }
  if (text.includes('ptz') || text.includes('球机')) {
    scenarios.push('大范围监控', '园区', '广场');
  }
  if (text.includes('fixed') || text.includes('枪机')) {
    scenarios.push('固定点位', '走廊', '出入口');
  }
  
  // 默认场景
  if (scenarios.length === 0) {
    scenarios.push('通用场景');
  }
  
  return [...new Set(scenarios)];
}
