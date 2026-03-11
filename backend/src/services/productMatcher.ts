import fs from 'fs';
import path from 'path';

// 产品库路径 (Docker容器内路径)
const PRODUCTS_FILE = '/app/products/products.json';

interface Product {
  id: number;
  vendor_id: number;
  vendor_name: string;
  name: string;
  type: string;
  specs: Record<string, any>;
  price: number;
  warranty: string;
  source?: string;
  created_at: string;
  updated_at?: string;
}

// 加载产品库
export function loadProducts(): Product[] {
  try {
    if (!fs.existsSync(PRODUCTS_FILE)) {
      console.error('产品库文件不存在:', PRODUCTS_FILE);
      return [];
    }
    const data = fs.readFileSync(PRODUCTS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('加载产品库失败:', error);
    return [];
  }
}

// 检测是否为配单/选型查询
export function isQuotationQuery(message: string): boolean {
  const quotationKeywords = [
    '配单', '选型', '推荐', '配置', '方案',
    '摄像头', 'nvr', 'dvr', '录像机', '监控',
    '海康', '大华', '宇视', '报价', '价格',
    '项目', '园区', '学校', '工厂', '商场',
    '需要', '想要', '帮忙', '帮我'
  ];
  
  const lowerMessage = message.toLowerCase();
  return quotationKeywords.some(kw => lowerMessage.includes(kw.toLowerCase()));
}

// 提取需求参数
export function extractRequirements(message: string): {
  productType?: string;
  cameraCount?: number;
  budget?: number;
  scenario?: string;
  brands?: string[];
} {
  const requirements: any = {};
  const lowerMessage = message.toLowerCase();
  
  // 检测产品类型
  if (lowerMessage.includes('摄像头') || lowerMessage.includes('camera') || lowerMessage.includes('ipc')) {
    requirements.productType = '摄像头';
  } else if (lowerMessage.includes('nvr') || lowerMessage.includes('录像机')) {
    requirements.productType = 'NVR';
  } else if (lowerMessage.includes('dvr')) {
    requirements.productType = 'DVR';
  } else if (lowerMessage.includes('存储')) {
    requirements.productType = '存储';
  } else if (lowerMessage.includes('交换机')) {
    requirements.productType = '交换机';
  }
  
  // 检测数量
  const countMatch = message.match(/(\d+)\s*(个|台|路|支|套)/);
  if (countMatch) {
    requirements.cameraCount = parseInt(countMatch[1]);
  }
  
  // 检测预算
  const budgetMatch = message.match(/(\d+)\s*(万|w|元)/i);
  if (budgetMatch) {
    const amount = parseInt(budgetMatch[1]);
    if (lowerMessage.includes('万') || lowerMessage.includes('w')) {
      requirements.budget = amount * 10000;
    } else {
      requirements.budget = amount;
    }
  }
  
  // 检测场景
  const scenarios = ['园区', '学校', '工厂', '商场', '小区', '办公楼', '仓库', '停车场'];
  for (const scene of scenarios) {
    if (lowerMessage.includes(scene)) {
      requirements.scenario = scene;
      break;
    }
  }
  
  // 检测品牌偏好
  const brands: string[] = [];
  if (lowerMessage.includes('海康')) brands.push('海康威视');
  if (lowerMessage.includes('大华')) brands.push('大华股份');
  if (lowerMessage.includes('宇视')) brands.push('宇视科技');
  if (brands.length > 0) {
    requirements.brands = brands;
  }
  
  return requirements;
}

// 匹配产品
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

// 生成配单回复
export function generateQuotationResponse(message: string): {
  isQuotation: boolean;
  response: string;
} {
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

// 兼容旧接口的导出
export function generateQuotation(requirements: any): any {
  const { matched } = matchProducts(requirements);
  return {
    id: 'local-' + Date.now(),
    products: matched,
    totalPrice: matched.reduce((sum, p) => sum + p.price, 0),
    createdAt: new Date().toISOString()
  };
}
