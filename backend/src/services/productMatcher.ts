import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';

// 产品库路径（Docker容器内路径，作为备用）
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

// 产品缓存
let productsCache: Product[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存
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

// 从数据库加载产品
async function loadProductsFromDB(): Promise<Product[]> {
  try {
    const db = await getDatabase();
    const rows = await db.all('SELECT * FROM products');
    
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

// 异步加载产品（优先从数据库）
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

// 同步版本（保持向后兼容）
export function loadProducts(): Product[] {
  const now = Date.now();
  
  // 检查缓存是否有效
  if (productsCache && (now - cacheTimestamp) < CACHE_TTL) {
    return productsCache;
  }
  
  // 同步版本只能从文件加载
  const products = loadProductsFromFile();
  productsCache = products;
  cacheTimestamp = now;
  return products;
}

// 清除产品缓存（供外部调用）
export function clearProductsCache(): void {
  productsCache = null;
  cacheTimestamp = 0;
}

// 配单关键词（预编译提高性能）
const QUOTATION_KEYWORDS = [
  '配单', '选型', '推荐', '配置', '方案',
  '摄像头', 'nvr', 'dvr', '录像机', '监控',
  '海康', '大华', '宇视', '安讯士', '博世', '报价', '价格',
  '项目', '园区', '学校', '工厂', '商场',
  '需要', '想要', '帮忙', '帮我'
];
const KEYWORD_SET = new Set(QUOTATION_KEYWORDS.flatMap(kw => [kw, kw.toLowerCase()]));

// 检测是否为配单/选型查询
export function isQuotationQuery(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  return QUOTATION_KEYWORDS.some(kw => lowerMessage.includes(kw.toLowerCase()));
}

// 预定义常量
const PRODUCT_TYPES: Array<{ keywords: string[]; type: string }> = [
  { keywords: ['摄像头', 'camera', 'ipc'], type: '摄像头' },
  { keywords: ['nvr', '录像机'], type: 'NVR' },
  { keywords: ['dvr'], type: 'DVR' },
  { keywords: ['存储'], type: '存储' },
  { keywords: ['交换机'], type: '交换机' },
];

const SCENARIOS = ['园区', '学校', '工厂', '商场', '小区', '办公楼', '仓库', '停车场'];

const BRAND_MAP: Record<string, string> = {
  '海康': '海康威视',
  '大华': '大华股份',
  '宇视': '宇视科技',
};

// 预编译正则表达式
const COUNT_REGEX = /(\d+)\s*(个|台|路|支|套)/;
const BUDGET_REGEX = /(\d+)\s*(万|w|元)/i;
const BUDGET_MULTIPLIER_REGEX = /(万|w)/i;

// 提取需求参数
export interface Requirements {
  productType?: string;
  cameraCount?: number;
  budget?: number;
  scenario?: string;
  brands?: string[];
}

export function extractRequirements(message: string): Requirements {
  const requirements: Requirements = {};
  const lowerMessage = message.toLowerCase();
  
  // 检测产品类型
  for (const { keywords, type } of PRODUCT_TYPES) {
    if (keywords.some(kw => lowerMessage.includes(kw.toLowerCase()))) {
      requirements.productType = type;
      break;
    }
  }
  
  // 检测数量
  const countMatch = COUNT_REGEX.exec(message);
  if (countMatch) {
    requirements.cameraCount = parseInt(countMatch[1], 10);
  }
  
  // 检测预算
  const budgetMatch = BUDGET_REGEX.exec(message);
  if (budgetMatch) {
    const amount = parseInt(budgetMatch[1], 10);
    const isTenThousand = BUDGET_MULTIPLIER_REGEX.test(budgetMatch[2]);
    requirements.budget = isTenThousand ? amount * 10000 : amount;
  }
  
  // 检测场景
  for (const scene of SCENARIOS) {
    if (lowerMessage.includes(scene)) {
      requirements.scenario = scene;
      break;
    }
  }
  
  // 检测品牌偏好
  const brands: string[] = [];
  for (const [keyword, brandName] of Object.entries(BRAND_MAP)) {
    if (lowerMessage.includes(keyword)) {
      brands.push(brandName);
    }
  }
  if (brands.length > 0) {
    requirements.brands = brands;
  }
  
  return requirements;
}

// 异步匹配产品
export async function matchProductsAsync(requirements: {
  productType?: string;
  cameraCount?: number;
  budget?: number;
  scenario?: string;
  brands?: string[];
}): Promise<{
  matched: Product[];
  recommendation: string;
}> {
  const products = await loadProductsAsync();
  
  if (products.length === 0) {
    return {
      matched: [],
      recommendation: '抱歉，本地产品库暂时无法访问。'
    };
  }
  
  // 过滤产品
  let matched = products;
  
  // 按类型过滤
  if (requirements.productType) {
    const type = requirements.productType.toLowerCase();
    // 摄像头类别映射
    const CAMERA_TYPES = ['枪机', '半球', '筒机', '全景相机', '球机', '摄像头'];
    const isCameraRequest = CAMERA_TYPES.some(t => type.includes(t)) || 
                            type.includes('camera') || 
                            type.includes('ipc');
    
    matched = matched.filter(p => {
      const pType = p.type.toLowerCase();
      const pName = p.name.toLowerCase();
      
      // 精确匹配
      if (pType === type || pName.includes(type)) return true;
      
      // 摄像头通用匹配 - 如果请求是摄像头，匹配所有摄像头子类型
      if (isCameraRequest && CAMERA_TYPES.some(t => pType.includes(t) || pName.includes(t))) {
        return true;
      }
      
      return false;
    });
  }
  
  // 按品牌过滤
  if (requirements.brands && requirements.brands.length > 0) {
    matched = matched.filter(p => 
      requirements.brands!.some(b => p.vendor_name.includes(b))
    );
  }
  
  // 按预算过滤（如果指定了预算且产品有价格）
  if (requirements.budget && requirements.cameraCount) {
    const perUnitBudget = requirements.budget / requirements.cameraCount;
    // 选择价格合适的产品（预算的 50%-120%），也包含价格为0的产品
    matched = matched.filter(p => 
      p.price === 0 || (p.price >= perUnitBudget * 0.5 && p.price <= perUnitBudget * 1.2)
    );
  }
  
  // 排序：有价格的产品按中等价位优先，价格为0的产品排后面
  matched.sort((a, b) => {
    if (a.price === 0 && b.price === 0) return 0;
    if (a.price === 0) return 1; // 价格为0的排后面
    if (b.price === 0) return -1;
    // 优先推荐中等价位产品（约 400 元）
    const aScore = Math.abs(Math.log(a.price) - 6);
    const bScore = Math.abs(Math.log(b.price) - 6);
    return aScore - bScore;
  });
  
  // 限制返回数量
  matched = matched.slice(0, 5);
  
  // 生成推荐文案
  let recommendation = '';
  if (matched.length > 0) {
    recommendation = `根据您的需求，我从本地产品库为您推荐以下${requirements.productType || '产品'}：\n\n`;
    matched.forEach((p, i) => {
      recommendation += `${i + 1}. **${p.vendor_name} ${p.name}**\n`;
      recommendation += `   - 类型：${p.type}\n`;
      recommendation += `   - 价格：¥${p.price}\n`;
      if (p.specs && p.specs.描述) {
        recommendation += `   - 描述：${p.specs.描述}\n`;
      }
      recommendation += '\n';
    });
    
    if (requirements.cameraCount && requirements.budget) {
      const totalCost = matched[0].price * requirements.cameraCount;
      recommendation += `**预算估算**：使用 ${matched[0].vendor_name} ${matched[0].name}，${requirements.cameraCount}台总价约 ¥${totalCost}\n\n`;
    }
    
    recommendation += '如需更详细的配单方案，请告诉我具体的使用场景和技术要求。';
  } else {
    recommendation = '抱歉，本地产品库中没有完全匹配您需求的产品。请尝试调整预算或品牌要求，或告诉我更多技术细节。';
  }
  
  return { matched, recommendation };
}

// 同步匹配产品（保持向后兼容）
export function matchProducts(requirements: {
  productType?: string;
  cameraCount?: number;
  budget?: number;
  scenario?: string;
  brands?: string[];
}): {
  matched: Product[];
  recommendation: string;
} {
  const products = loadProducts();
  
  if (products.length === 0) {
    return {
      matched: [],
      recommendation: '抱歉，本地产品库暂时无法访问。'
    };
  }
  
  // 过滤产品
  let matched = products;
  
  // 按类型过滤
  if (requirements.productType) {
    matched = matched.filter(p => 
      p.type === requirements.productType || 
      p.name.toLowerCase().includes(requirements.productType!.toLowerCase())
    );
  }
  
  // 按品牌过滤
  if (requirements.brands && requirements.brands.length > 0) {
    matched = matched.filter(p => 
      requirements.brands!.some(b => p.vendor_name.includes(b))
    );
  }
  
  // 按预算过滤（如果指定了预算且产品有价格）
  if (requirements.budget && requirements.cameraCount) {
    const perUnitBudget = requirements.budget / requirements.cameraCount;
    // 选择价格合适的产品（预算的 50%-120%），也包含价格为0的产品
    matched = matched.filter(p => 
      p.price === 0 || (p.price >= perUnitBudget * 0.5 && p.price <= perUnitBudget * 1.2)
    );
  }
  
  // 排序：有价格的产品按中等价位优先，价格为0的产品排后面
  matched.sort((a, b) => {
    if (a.price === 0 && b.price === 0) return 0;
    if (a.price === 0) return 1; // 价格为0的排后面
    if (b.price === 0) return -1;
    // 优先推荐中等价位产品（约 400 元）
    const aScore = Math.abs(Math.log(a.price) - 6);
    const bScore = Math.abs(Math.log(b.price) - 6);
    return aScore - bScore;
  });
  
  // 限制返回数量
  matched = matched.slice(0, 5);
  
  // 生成推荐文案
  let recommendation = '';
  if (matched.length > 0) {
    recommendation = `根据您的需求，我从本地产品库为您推荐以下${requirements.productType || '产品'}：\n\n`;
    matched.forEach((p, i) => {
      recommendation += `${i + 1}. **${p.vendor_name} ${p.name}**\n`;
      recommendation += `   - 类型：${p.type}\n`;
      recommendation += `   - 价格：¥${p.price}\n`;
      if (p.specs && p.specs.描述) {
        recommendation += `   - 描述：${p.specs.描述}\n`;
      }
      recommendation += '\n';
    });
    
    if (requirements.cameraCount && requirements.budget) {
      const totalCost = matched[0].price * requirements.cameraCount;
      recommendation += `**预算估算**：使用 ${matched[0].vendor_name} ${matched[0].name}，${requirements.cameraCount}台总价约 ¥${totalCost}\n\n`;
    }
    
    recommendation += '如需更详细的配单方案，请告诉我具体的使用场景和技术要求。';
  } else {
    recommendation = '抱歉，本地产品库中没有完全匹配您需求的产品。请尝试调整预算或品牌要求，或告诉我更多技术细节。';
  }
  
  return { matched, recommendation };
}

// 生成配单回复结果接口
export interface QuotationResponse {
  isQuotation: boolean;
  response: string;
}

// 生成配单回复（异步版本）
export async function generateQuotationResponseAsync(message: string): Promise<QuotationResponse> {
  if (!isQuotationQuery(message)) {
    return { isQuotation: false, response: '' };
  }
  
  const requirements = extractRequirements(message);
  const { recommendation } = await matchProductsAsync(requirements);
  
  return {
    isQuotation: true,
    response: recommendation
  };
}

// 生成配单回复（同步版本，保持向后兼容）
export function generateQuotationResponse(message: string): QuotationResponse {
  if (!isQuotationQuery(message)) {
    return { isQuotation: false, response: '' };
  }
  
  const requirements = extractRequirements(message);
  const { recommendation } = matchProducts(requirements);
  
  return {
    isQuotation: true,
    response: recommendation
  };
}

// 配单结果接口
export interface QuotationResult {
  id: string;
  products: Product[];
  totalPrice: number;
  createdAt: string;
}

// 兼容旧接口的导出（异步版本）
export async function generateQuotationAsync(requirements: Requirements): Promise<QuotationResult> {
  const { matched } = await matchProductsAsync(requirements);
  return {
    id: `local-${Date.now()}`,
    products: matched,
    totalPrice: matched.reduce((sum, p) => sum + p.price, 0),
    createdAt: new Date().toISOString()
  };
}

// 兼容旧接口的导出（同步版本）
export function generateQuotation(requirements: Requirements): QuotationResult {
  const { matched } = matchProducts(requirements);
  return {
    id: `local-${Date.now()}`,
    products: matched,
    totalPrice: matched.reduce((sum, p) => sum + p.price, 0),
    createdAt: new Date().toISOString()
  };
}
