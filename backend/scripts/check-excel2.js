const xlsx = require('xlsx');

// 读取第二个 Excel 文件查看表头
const file = '/home/【售前】【项目IP】2025Q4Hikvision IP products quotation type P-2025Q4 0930(For Internal Use Only).xlsx';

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
    console.log(`第 ${i + 1} 行:`, data[i]?.slice(0, 8)); // 只显示前8列
  }
}
