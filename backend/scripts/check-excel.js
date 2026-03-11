const xlsx = require('xlsx');
const fs = require('fs');

// 读取第一个 Excel 文件查看表头
const file = '/home/【售前】【后端】2025Q4Hikvision Backend Products Pricelist-2025Q4(10.17).xlsx';

console.log('读取文件:', file);
const workbook = xlsx.readFile(file);

// 查看每个工作表的前几行
for (const sheetName of workbook.SheetNames.slice(0, 3)) {
  console.log('\n========================================');
  console.log('工作表:', sheetName);
  console.log('========================================');
  
  const sheet = workbook.Sheets[sheetName];
  const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });
  
  // 显示前 5 行
  for (let i = 0; i < Math.min(5, data.length); i++) {
    console.log(`第 ${i + 1} 行:`, data[i]);
  }
}
