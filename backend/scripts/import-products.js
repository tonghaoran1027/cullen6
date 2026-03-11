const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

// 产品库路径
const DATA_DIR = '/root/.openclaw/workspace/data/security_bid';
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const VENDORS_FILE = path.join(DATA_DIR, 'vendors.json');

// 确保目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// 读取现有产品库
let products = [];
let vendors = [];
let maxProductId = 0;
let maxVendorId = 0;

if (fs.existsSync(PRODUCTS_FILE)) {
  products = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));
  maxProductId = products.reduce((max, p) => Math.max(max, p.id), 0);
}

if (fs.existsSync(VENDORS_FILE)) {
  vendors = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf8'));
  maxVendorId = vendors.reduce((max, v) => Math.max(max, v.id), 0);
}

// 确保海康威视厂商存在
let hikvision = vendors.find(v => v.name === '海康威视');
if (!hikvision) {
  maxVendorId++;
  hikvision = {
    id: maxVendorId,
    name: '海康威视',
    category: '国内',
    contact: '400-700-5998',
    website: 'www.hikvision.com',
    notes: '国内安防龙头',
    created_at: new Date().toISOString()
  };
  vendors.push(hikvision);
}

// 安全地转换为字符串
function safeString(val) {
  if (val === undefined || val === null) return '';
  return String(val).trim();
}

// 解析Excel文件
function parseExcel(filePath) {
  console.log(`正在读取: ${path.basename(filePath)}`);
  const workbook = xlsx.readFile(filePath);
  const result = [];
  
  for (const sheetName of workbook.SheetNames) {
    try {
      const sheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });
      
      if (!data || data.length === 0) {
        console.log(`  工作表 "${sheetName}": 空表，跳过`);
        continue;
      }
      
      // 查找表头行
      let headerRow = -1;
      for (let i = 0; i < Math.min(20, data.length); i++) {
        const row = data[i];
        if (!row) continue;
        
        for (const cell of row) {
          const cellStr = safeString(cell).toLowerCase();
          if (cellStr.includes('型号') || cellStr.includes('model') || 
              cellStr.includes('product') || cellStr.includes('pn') ||
              cellStr.includes('价格') || cellStr.includes('price')) {
            headerRow = i;
            break;
          }
        }
        if (headerRow !== -1) break;
      }
      
      if (headerRow === -1) {
        console.log(`  工作表 "${sheetName}": 未找到表头，跳过`);
        continue;
      }
      
      const headers = data[headerRow].map(h => safeString(h));
      console.log(`  工作表 "${sheetName}": 找到 ${headers.length} 列, 表头在第 ${headerRow + 1} 行`);
      
      // 查找列索引
      const modelCol = headers.findIndex(h => {
        const hl = h.toLowerCase();
        return hl.includes('型号') || hl.includes('model') || hl.includes('pn') || hl.includes('product No');
      });
      
      const descCol = headers.findIndex(h => {
        const hl = h.toLowerCase();
        return hl.includes('描述') || hl.includes('description') || hl.includes('产品名称') || hl.includes('product name');
      });
      
      const priceCol = headers.findIndex(h => {
        const hl = h.toLowerCase();
        return hl.includes('价格') || hl.includes('price') || hl.includes('单价') || hl.includes('list price');
      });
      
      const typeCol = headers.findIndex(h => {
        const hl = h.toLowerCase();
        return hl.includes('类型') || hl.includes('type') || hl.includes('category') || hl.includes('系列');
      });
      
      if (modelCol === -1) {
        console.log(`  工作表 "${sheetName}": 未找到型号列，跳过`);
        continue;
      }
      
      console.log(`    型号列: ${modelCol}, 描述列: ${descCol}, 价格列: ${priceCol}`);
      
      // 解析数据行
      let rowCount = 0;
      for (let i = headerRow + 1; i < data.length; i++) {
        const row = data[i];
        if (!row || !Array.isArray(row)) continue;
        
        const modelCell = row[modelCol];
        if (modelCell === undefined || modelCell === null) continue;
        
        const model = safeString(modelCell);
        if (!model || model.length < 3) continue;
        
        // 过滤掉表头或无效行
        const modelLower = model.toLowerCase();
        if (modelLower.includes('model') || modelLower.includes('型号') || 
            modelLower.includes('product') || modelLower.includes('note')) continue;
        
        const description = descCol >= 0 && row[descCol] !== undefined ? safeString(row[descCol]) : '';
        const priceStr = priceCol >= 0 && row[priceCol] !== undefined ? safeString(row[priceCol]) : '';
        const type = typeCol >= 0 && row[typeCol] !== undefined ? safeString(row[typeCol]) : '';
        
        // 解析价格
        let price = 0;
        if (priceStr) {
          // 移除货币符号和逗号
          const cleanPrice = priceStr.replace(/[$,\s]/g, '').replace(/[^\d.]/g, '');
          if (cleanPrice) {
            price = parseFloat(cleanPrice);
          }
        }
        
        // 推断产品类型
        let productType = '其他';
        if (type) {
          productType = type;
        } else if (description) {
          const desc = description.toLowerCase();
          const sheet = sheetName.toLowerCase();
          
          if (desc.includes('camera') || desc.includes('摄像头') || desc.includes('ipc') || 
              desc.includes('bullet') || desc.includes('dome') || desc.includes('turret')) {
            productType = '摄像头';
          } else if (desc.includes('nvr') || desc.includes('录像机') || desc.includes('network video recorder')) {
            productType = 'NVR';
          } else if (desc.includes('dvr') || desc.includes('digital video recorder')) {
            productType = 'DVR';
          } else if (desc.includes('switch') || desc.includes('交换机')) {
            productType = '交换机';
          } else if (desc.includes('storage') || desc.includes('存储') || desc.includes('硬盘')) {
            productType = '存储';
          } else if (sheet.includes('dvr')) {
            productType = 'DVR';
          } else if (sheet.includes('camera') || sheet.includes('ipc')) {
            productType = '摄像头';
          }
        }
        
        result.push({
          model,
          description,
          price,
          type: productType,
          sheet: sheetName
        });
        rowCount++;
      }
      
      console.log(`    解析到 ${rowCount} 个产品`);
      
    } catch (sheetError) {
      console.error(`  工作表 "${sheetName}" 解析错误:`, sheetError.message);
    }
  }
  
  return result;
}

// 读取Excel文件
const excelFiles = fs.readdirSync('/home')
  .filter(f => f.endsWith('.xlsx'))
  .map(f => path.join('/home', f));

let newProductsCount = 0;
let updatedProductsCount = 0;

for (const file of excelFiles) {
  if (!fs.existsSync(file)) {
    console.log(`文件不存在: ${file}`);
    continue;
  }
  
  try {
    const items = parseExcel(file);
    console.log(`  总计解析到 ${items.length} 个产品\n`);
    
    for (const item of items) {
      // 检查是否已存在
      const existing = products.find(p => p.name === item.model && p.vendor_name === '海康威视');
      
      if (existing) {
        // 更新现有产品
        if (item.price > 0) {
          existing.price = item.price;
        }
        if (item.description) {
          existing.specs = { ...existing.specs, 描述: item.description };
        }
        existing.updated_at = new Date().toISOString();
        updatedProductsCount++;
      } else {
        // 添加新产品
        maxProductId++;
        products.push({
          id: maxProductId,
          vendor_id: hikvision.id,
          vendor_name: '海康威视',
          name: item.model,
          type: item.type,
          specs: {
            描述: item.description,
            来源工作表: item.sheet
          },
          price: item.price,
          warranty: '3年',
          source: path.basename(file),
          created_at: new Date().toISOString()
        });
        newProductsCount++;
      }
    }
  } catch (error) {
    console.error(`读取文件失败: ${file}`, error.message);
    console.error(error.stack);
  }
}

// 保存产品库
fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(products, null, 2));
fs.writeFileSync(VENDORS_FILE, JSON.stringify(vendors, null, 2));

console.log('\n====================================');
console.log('产品库更新完成！');
console.log('====================================');
console.log(`厂商数量: ${vendors.length}`);
console.log(`产品总数: ${products.length}`);
console.log(`新增产品: ${newProductsCount}`);
console.log(`更新产品: ${updatedProductsCount}`);
console.log('\n产品类型分布:');

const typeCount = {};
for (const p of products) {
  typeCount[p.type] = (typeCount[p.type] || 0) + 1;
}
for (const [type, count] of Object.entries(typeCount).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${type}: ${count}`);
}

// 显示前10个产品示例
console.log('\n产品示例 (前10个):');
products.slice(0, 10).forEach(p => {
  console.log(`  - ${p.name} (${p.type}): ¥${p.price}`);
});
