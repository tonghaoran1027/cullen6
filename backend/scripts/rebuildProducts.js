const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

// 动态查找 Excel 文件
function findExcelFiles() {
  const files = [];
  const homeFiles = fs.readdirSync('/home');
  
  for (const file of homeFiles) {
    if (file.endsWith('.xlsx') || file.endsWith('.xls')) {
      // 查找海康相关的文件
      if (/hikvision|海康|后端|backend|ip|project/i.test(file)) {
        files.push(path.join('/home', file));
      }
    }
  }
  
  return files;
}

const EXCEL_FILES = findExcelFiles();

// 输出路径
const OUTPUT_DIR = '/root/.openclaw/workspace/data/security_bid';
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'products.json');

// 确保输出目录存在
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

let productId = 1;
const products = [];
const seenProducts = new Set(); // 去重

// 产品类型识别
function detectProductType(name, description = '', sheetName = '') {
  const text = (name + ' ' + description + ' ' + sheetName).toUpperCase();
  
  // 摄像头系列
  if (/DS-2CD|DS-2CE|DS-2DE|IPC-|BULLET|DOME|PTZ|CAMERA|枪机|半球|球机|筒机/i.test(text)) {
    if (/PTZ|球机|SPEED DOME|DS-2DE|MINI PTZ/i.test(text)) return '球机/PTZ';
    if (/DOME|半球|TURRET|DS-2CD2|SF|DF/i.test(text)) return '半球';
    if (/FISHEYE|鱼眼|全景|PANOVU|PANO/i.test(text)) return '全景相机';
    if (/THERMAL|热成像/i.test(text)) return '热成像';
    if (/BULLET|筒机|DS-2CD1|DS-2CD3|3 SERIES|6 SERIES/i.test(text)) return '枪机';
    if (/EXPLOSION|防爆/i.test(text)) return '防爆相机';
    if (/CORROSION|防腐/i.test(text)) return '防腐相机';
    if (/TEMPERATURE|高温/i.test(text)) return '耐高温相机';
    if (/VIBRATION|抗震/i.test(text)) return '抗震相机';
    return '摄像头';
  }
  
  // 录像机
  if (/NVR|DVR|DS-7|DS-8|录像机|RECORDER/i.test(text)) {
    if (/NVR/i.test(text)) return 'NVR';
    if (/DVR/i.test(text)) return 'DVR';
    return '录像机';
  }
  
  // 存储
  if (/NAS|IP-SAN|CVR|磁盘阵列|STORAGE/i.test(text)) {
    return '存储设备';
  }
  
  // 交换机
  if (/SWITCH|交换机|DS-3E/i.test(text)) {
    return '交换机';
  }
  
  // 监视器
  if (/MONITOR|监视器|显示器|DS-D/i.test(text)) {
    return '监视器';
  }
  
  // 解码器
  if (/DECODER|解码器|DS-6/i.test(text)) {
    return '解码器';
  }
  
  // 服务器
  if (/SERVER|服务器|工作站|WORKSTATION/i.test(text)) {
    return '服务器';
  }
  
  // 配件
  if (/支架|电源|防水箱|镜头|CABLE|CABINET|ACCESSORY|配件/i.test(text)) {
    return '配件';
  }
  
  return '其他';
}

// 提取规格信息
function extractSpecs(row, headers) {
  const specs = {};
  
  for (const header of headers) {
    const value = row[header];
    if (value === undefined || value === null || value === '') continue;
    
    const headerStr = header.toString().trim();
    const valueStr = value.toString().trim();
    
    if (/分辨率|Resolution|MP|Megapixel|像素/i.test(headerStr)) {
      specs['分辨率'] = valueStr;
    } else if (/帧率|Frame Rate|FPS/i.test(headerStr)) {
      specs['帧率'] = valueStr;
    } else if (/夜视|红外|IR|IR Range|Night Vision/i.test(headerStr)) {
      specs['夜视距离'] = valueStr;
    } else if (/防护|IP等级|IP Rating|IP67|IP66/i.test(headerStr)) {
      specs['防护等级'] = valueStr;
    } else if (/焦距|Lens|Focal Length/i.test(headerStr)) {
      specs['焦距'] = valueStr;
    } else if (/视场角|FOV|Angle of View/i.test(headerStr)) {
      specs['视场角'] = valueStr;
    } else if (/编码|Compression|H\.265|H\.264/i.test(headerStr)) {
      specs['编码格式'] = valueStr;
    } else if (/存储|Storage|SD Card/i.test(headerStr)) {
      specs['存储'] = valueStr;
    } else if (/通道|Channel/i.test(headerStr)) {
      specs['通道数'] = valueStr;
    } else if (/POE|PoE|Power/i.test(headerStr)) {
      specs['供电'] = valueStr;
    } else if (/音频|Audio|Mic|Speaker/i.test(headerStr)) {
      specs['音频'] = valueStr;
    } else if (/智能|AI|分析|Detection|Recognition/i.test(headerStr)) {
      specs['智能功能'] = valueStr;
    } else if (/描述|Description|Specification|Product Description/i.test(headerStr) && valueStr.length > 5) {
      specs['描述'] = valueStr.substring(0, 300);
    }
  }
  
  return specs;
}

// 解析价格
function parsePrice(priceValue) {
  if (priceValue === null || priceValue === undefined || priceValue === '') {
    return 0;
  }
  
  if (typeof priceValue === 'number') {
    return priceValue;
  }
  
  const priceStr = priceValue.toString().replace(/[,\s$￥]/g, '');
  const match = priceStr.match(/(\d+\.?\d*)/);
  if (match) {
    const price = parseFloat(match[1]);
    if (price > 100000) return 0; // 异常值
    return price;
  }
  
  return 0;
}

// 智能查找列
function findColumns(headers, firstRow) {
  const result = {
    model: null,
    name: null,
    description: null,
    price: null,
    category: null
  };
  
  for (const header of headers) {
    const headerLower = header.toString().toLowerCase();
    const value = firstRow[header];
    
    // 型号列
    if (!result.model && /型号|model|product no|item no|product model|物料编码|产品型号/i.test(header)) {
      result.model = header;
    }
    
    // 名称列
    if (!result.name && /名称|name|description|产品名称|product name/i.test(header)) {
      result.name = header;
    }
    
    // 描述列
    if (!result.description && /描述|description|spec|specification|规格|product description/i.test(header)) {
      result.description = header;
    }
    
    // 价格列
    if (!result.price && /价格|price|list price|unit price|单价|cost|报价|标准价格/i.test(header)) {
      result.price = header;
    }
  }
  
  // 如果没有找到，使用启发式方法
  if (!result.model && !result.name) {
    // 找包含型号特征（DS- 或 IPC-）的列
    for (const header of headers) {
      const val = (firstRow[header] || '').toString();
      if (/^(DS-|IPC-)/i.test(val)) {
        result.model = header;
        break;
      }
    }
    
    // 如果还是没找到，使用前两个非空列
    if (!result.model) {
      const nonEmpty = headers.filter(h => firstRow[h] !== '' && firstRow[h] !== undefined);
      if (nonEmpty.length > 0) result.model = nonEmpty[0];
      if (nonEmpty.length > 1) result.description = nonEmpty[1];
    }
  }
  
  return result;
}

// 处理单个工作表
function processSheet(sheet, sheetName, fileName) {
  const data = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  
  if (data.length === 0) return 0;
  
  const headers = Object.keys(data[0]);
  const cols = findColumns(headers, data[0]);
  
  if (!cols.model && !cols.name) {
    console.log(`  ⚠️ 跳过 "${sheetName}": 无法识别列`);
    return 0;
  }
  
  console.log(`  工作表 "${sheetName}": ${data.length} 行`);
  
  let count = 0;
  let skipCount = 0;
  
  for (const row of data) {
    let model = cols.model ? row[cols.model] : '';
    let name = cols.name ? row[cols.name] : '';
    let description = cols.description ? row[cols.description] : '';
    
    model = model !== undefined && model !== null ? model.toString().trim() : '';
    name = name !== undefined && name !== null ? name.toString().trim() : '';
    description = description !== undefined && description !== null ? description.toString().trim() : '';
    
    if (!model && !name) {
      skipCount++;
      continue;
    }
    
    // 跳过表头
    if (/^(型号|model|product|item|description|名称|series)$/i.test(model)) continue;
    
    const productName = model || name;
    const productDesc = description || name;
    
    // 去重检查
    if (seenProducts.has(productName)) continue;
    seenProducts.add(productName);
    
    const productType = detectProductType(productName, productDesc, sheetName);
    const price = cols.price ? parsePrice(row[cols.price]) : 0;
    const specs = extractSpecs(row, headers);
    
    if (sheetName) specs['产品系列'] = sheetName;
    if (productDesc && productDesc.length > 5 && !specs['描述']) {
      specs['描述'] = productDesc.substring(0, 300);
    }
    
    const product = {
      id: productId++,
      vendor_id: 1,
      vendor_name: '海康威视',
      name: productName,
      type: productType,
      specs: specs,
      price: price,
      warranty: '3年',
      source: fileName,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    products.push(product);
    count++;
  }
  
  console.log(`    ✓ 提取 ${count} 个 (跳过 ${skipCount})`);
  return count;
}

// 主函数
console.log('=== 重建产品库 ===\n');
console.log('找到文件:', EXCEL_FILES.map(f => path.basename(f)).join(', '));

for (const filePath of EXCEL_FILES) {
  if (!fs.existsSync(filePath)) {
    console.log(`\n✗ 不存在: ${path.basename(filePath)}`);
    continue;
  }
  
  const fileName = path.basename(filePath);
  console.log(`\n📁 处理: ${fileName}`);
  
  try {
    const workbook = XLSX.readFile(filePath);
    console.log(`  工作表: ${workbook.SheetNames.length} 个`);
    
    let total = 0;
    for (const sheetName of workbook.SheetNames) {
      if (/^log|说明|readme|instruction$/i.test(sheetName)) {
        console.log(`  跳过 "${sheetName}"`);
        continue;
      }
      
      const sheet = workbook.Sheets[sheetName];
      total += processSheet(sheet, sheetName, fileName);
    }
    
    console.log(`  📊 小计: ${total} 个产品`);
  } catch (error) {
    console.error(`  ✗ 错误: ${error.message}`);
  }
}

// 统计
console.log(`\n=== 汇总 ===`);
console.log(`总产品数: ${products.length} 个`);

const typeCount = {};
for (const p of products) {
  typeCount[p.type] = (typeCount[p.type] || 0) + 1;
}

console.log('\n产品类型:');
for (const [type, count] of Object.entries(typeCount).sort((a, b) => b[1] - a[1]).slice(0, 20)) {
  console.log(`  ${type}: ${count} 个`);
}

const withPrice = products.filter(p => p.price > 0);
console.log(`\n价格信息: ${withPrice.length}/${products.length} 个产品有价格`);

// 保存
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(products, null, 2));
console.log(`\n✓ 已保存: ${OUTPUT_FILE}`);

const backupDir = path.join(__dirname, '../data');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
fs.writeFileSync(path.join(backupDir, 'products.json'), JSON.stringify(products, null, 2));
console.log(`✓ 已备份: ${path.join(backupDir, 'products.json')}`);

// 显示示例
console.log(`\n=== 示例产品 ===`);
const samples = [
  products.find(p => p.type === '枪机'),
  products.find(p => p.type === '半球'),
  products.find(p => p.type === '球机/PTZ'),
  products.find(p => p.type === 'NVR')
].filter(Boolean);

for (let i = 0; i < samples.length; i++) {
  const p = samples[i];
  console.log(`\n[${i+1}] ${p.name} (${p.type})`);
  console.log(`   价格: ¥${p.price || '未标价'}`);
  console.log(`   规格: ${Object.entries(p.specs).slice(0, 3).map(([k,v]) => `${k}:${v}`).join(', ')}`);
}
