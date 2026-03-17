import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import Tesseract from 'tesseract.js';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export interface ParsedDocument {
  text: string;
  tables: Array<Array<string[]>>;
  metadata: {
    filename: string;
    fileType: string;
    pageCount?: number;
  };
}

// 提取信息结果接口
export interface ExtractedInfo {
  projectName?: string;
  projectType?: string;
  budget?: number;
  locations: Array<{
    name: string;
    count: number;
    type: string;
  }>;
  requirements: string[];
}

// 预编译正则表达式
const REGEX_PATTERNS = {
  projectName: /项目名称[：:]\s*(.+)/,
  budget: /预算[：:]?\s*[¥￥]?\s*(\d+)/,
  cameraMatches: /(\d+)\s*[个台路]?\s*(枪机|半球|球机|摄像机)/g,
  resolution: /(\d+)[万Kk]\s*像素?/,
  irDistance: /红外[距离]?[：:]?\s*(\d+)\s*米/,
};

// 临时文件目录
const TEMP_DIR = os.tmpdir();

// 解析PDF文件
async function parsePDF(buffer: Buffer, filename: string): Promise<ParsedDocument> {
  const data = await pdfParse(buffer);
  
  return {
    text: data.text,
    tables: [], // PDF表格解析较复杂，可后续增强
    metadata: {
      filename,
      fileType: 'pdf',
      pageCount: data.numpages,
    },
  };
}

// 解析Word文件
async function parseWord(buffer: Buffer, filename: string): Promise<ParsedDocument> {
  const result = await mammoth.extractRawText({ buffer });
  
  return {
    text: result.value,
    tables: [],
    metadata: {
      filename,
      fileType: 'docx',
    },
  };
}

// 解析Excel文件
async function parseExcel(buffer: Buffer, filename: string): Promise<ParsedDocument> {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  let text = '';
  const tables: Array<Array<string[]>> = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as string[][];
    
    if (jsonData.length > 0) {
      text += `\n=== ${sheetName} ===\n`;
      jsonData.forEach((row: string[]) => {
        text += row.join('\t') + '\n';
      });
      tables.push(jsonData);
    }
  }

  return {
    text: text.trim(),
    tables,
    metadata: {
      filename,
      fileType: 'xlsx',
    },
  };
}

// 解析图片（OCR）
async function parseImage(buffer: Buffer, filename: string): Promise<ParsedDocument> {
  // 生成安全临时文件路径
  const timestamp = Date.now();
  const safeFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
  const tempFile = path.join(TEMP_DIR, `${timestamp}_${safeFilename}`);
  
  await fs.writeFile(tempFile, buffer);

  try {
    const result = await Tesseract.recognize(tempFile, 'chi_sim+eng', {
      logger: () => {}, // 静默日志
    });

    return {
      text: result.data.text,
      tables: [],
      metadata: {
        filename,
        fileType: 'image',
      },
    };
  } finally {
    // 清理临时文件（忽略错误）
    fs.unlink(tempFile).catch(() => {});
  }
}

// 主解析函数
export async function parseFile(
  buffer: Buffer,
  filename: string,
  mimetype: string
): Promise<ParsedDocument> {
  const ext = filename.toLowerCase().split('.').pop();

  // 根据文件类型选择解析器
  if (mimetype === 'application/pdf' || ext === 'pdf') {
    return parsePDF(buffer, filename);
  }

  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    return parseWord(buffer, filename);
  }

  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    ext === 'xlsx' ||
    ext === 'xls'
  ) {
    return parseExcel(buffer, filename);
  }

  if (mimetype.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff'].includes(ext || '')) {
    return parseImage(buffer, filename);
  }

  // 文本文件直接读取
  if (mimetype.startsWith('text/') || ext === 'txt' || ext === 'csv') {
    return {
      text: buffer.toString('utf-8'),
      tables: [],
      metadata: {
        filename,
        fileType: ext || 'txt',
      },
    };
  }

  throw new Error(`不支持的文件类型: ${mimetype}`);
}

// 提取关键信息
export function extractKeyInfo(parsedDoc: ParsedDocument): ExtractedInfo {
  const text = parsedDoc.text;
  const result: ExtractedInfo = {
    locations: [],
    requirements: [],
  };

  // 提取项目名称
  const projectNameMatch = REGEX_PATTERNS.projectName.exec(text);
  if (projectNameMatch?.[1]) {
    result.projectName = projectNameMatch[1].trim();
  }

  // 提取预算（假设单位是万）
  const budgetMatch = REGEX_PATTERNS.budget.exec(text);
  if (budgetMatch?.[1]) {
    result.budget = parseInt(budgetMatch[1], 10) * 10000;
  }

  // 提取点位数量（重置lastIndex以支持全局匹配）
  REGEX_PATTERNS.cameraMatches.lastIndex = 0;
  const cameraMatches = text.matchAll(REGEX_PATTERNS.cameraMatches);
  for (const match of cameraMatches) {
    if (match[1] && match[2]) {
      result.locations.push({
        name: '未指定位置',
        count: parseInt(match[1], 10),
        type: match[2],
      });
    }
  }

  // 提取分辨率要求
  const resolutionMatch = REGEX_PATTERNS.resolution.exec(text);
  if (resolutionMatch?.[1]) {
    result.requirements.push(`分辨率要求: ${resolutionMatch[1]}万像素`);
  }

  // 提取红外距离要求
  const irMatch = REGEX_PATTERNS.irDistance.exec(text);
  if (irMatch?.[1]) {
    result.requirements.push(`红外距离: ${irMatch[1]}米`);
  }

  return result;
}
