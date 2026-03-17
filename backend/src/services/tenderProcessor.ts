import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const OPENCLAW_URL = process.env.OPENCLAW_URL || 'http://localhost:18789';
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN || '';

// OpenClaw超时时间
const REQUEST_TIMEOUT = 120000;

// 并发翻译配置 - 优化为更大批次减少请求数
const BATCH_CONCURRENCY = 5;      // 同时请求的批次数
const BATCH_ITEMS_COUNT = 10;     // 每批合并的条目数（关键优化：增大批次）
const BATCH_DELAY = 100;          // 批次间最小延迟

// 智能合并阈值
const SHORT_TEXT_THRESHOLD = 1000; // 字符数阈值，低于此值的文本可合并

// 提取的文档项接口
export interface ExtractedItem {
  clause_number: string;
  level: number;
  type: 'Heading' | 'Content';
  content: string;
  content_chinese?: string;
  translation_status?: 'pending' | 'completed' | 'error';
}

// 翻译进度回调
export type TranslationProgressCallback = (current: number, total: number, item: string) => void;

/**
 * 分析文档结构
 */
export async function analyzeDocumentStructure(filePath: string, fileType: string): Promise<any[]> {
  console.log(`[TenderProcessor] ====== 开始分析文档 ======`);
  console.log(`[TenderProcessor] 文件路径: ${filePath}`);
  console.log(`[TenderProcessor] 文件类型: ${fileType}`);

  try {
    // 提取带结构的文档内容
    const extractedItems = await extractStructuredDocument(filePath, fileType);
    console.log(`[TenderProcessor] 提取到 ${extractedItems.length} 个条目`);

    if (!extractedItems || extractedItems.length === 0) {
      return createDefaultStructure();
    }

    // 构建树形结构
    const treeStructure = buildTreeFromExtractedItems(extractedItems);
    console.log(`[TenderProcessor] 构建完成，共 ${treeStructure.length} 个顶层节点`);

    return treeStructure;

  } catch (error: any) {
    console.error(`[TenderProcessor] 文档分析失败:`, error.message);
    return createDefaultStructure();
  }
}

/**
 * 提取带结构的完整文档内容
 */
async function extractStructuredDocument(filePath: string, fileType: string): Promise<ExtractedItem[]> {
  const ext = fileType.toLowerCase();
  
  if (ext === '.docx') {
    return await extractStructuredFromDocx(filePath);
  }
  
  // 对于其他格式，先提取纯文本，然后解析结构
  let fullContent = '';
  if (ext === '.txt' || ext === '.csv') {
    fullContent = fs.readFileSync(filePath, 'utf-8');
  } else if (ext === '.pdf') {
    fullContent = await extractFromPdf(filePath);
  } else if (ext === '.doc') {
    fullContent = await extractFromOldWord(filePath);
  } else if (ext === '.xlsx' || ext === '.xls') {
    fullContent = await extractFromExcel(filePath);
  }
  
  return parseStructuredContent(fullContent);
}

/**
 * 从PDF提取文本
 */
async function extractFromPdf(filePath: string): Promise<string> {
  try {
    const pdfParse = require('pdf-parse');
    const buffer = fs.readFileSync(filePath);
    const data = await pdfParse(buffer);
    return data.text || '';
  } catch (error: any) {
    console.error('[TenderProcessor] PDF解析失败:', error.message);
    return '';
  }
}

/**
 * 从旧版Word提取文本
 */
async function extractFromOldWord(filePath: string): Promise<string> {
  try {
    const textract = require('textract');
    return new Promise((resolve, reject) => {
      textract.fromFileWithPath(filePath, (error: any, text: string) => {
        if (error) reject(error);
        else resolve(text || '');
      });
    });
  } catch (error: any) {
    console.error('[TenderProcessor] Word解析失败:', error.message);
    return '';
  }
}

/**
 * 从Excel提取文本
 */
async function extractFromExcel(filePath: string): Promise<string> {
  try {
    const XLSX = require('xlsx');
    const workbook = XLSX.readFile(filePath);
    let text = '';
    
    workbook.SheetNames.forEach((sheetName: string) => {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      text += `Sheet: ${sheetName}\n`;
      data.forEach((row: any[]) => {
        text += row.join('\t') + '\n';
      });
      text += '\n';
    });
    
    return text;
  } catch (error: any) {
    console.error('[TenderProcessor] Excel解析失败:', error.message);
    return '';
  }
}

/**
 * 数字章节排序比较函数
 * 正确排序: 1, 2, 3... 9, 10, 11 (不是 1, 10, 11, 2, 3...)
 */
function compareClauseNumbers(a: string, b: string): number {
  // 空字符串排最后
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  
  const partsA = a.split('.').map(Number);
  const partsB = b.split('.').map(Number);
  
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const numA = partsA[i] || 0;
    const numB = partsB[i] || 0;
    if (numA !== numB) return numA - numB;
  }
  return 0;
}

/**
 * 从docx提取带样式的文本
 * 核心函数：根据Word样式自动生成章节号
 */
async function extractStructuredFromDocx(filePath: string): Promise<ExtractedItem[]> {
  try {
    const JSZip = require('jszip');
    const xml2js = require('xml2js');
    
    const buffer = fs.readFileSync(filePath);
    const zip = await JSZip.loadAsync(buffer);
    
    // 读取document.xml
    const documentXml = await zip.file('word/document.xml')?.async('text');
    if (!documentXml) return [];
    
    // 解析XML
    const parser = new xml2js.Parser({ explicitArray: false });
    const doc = await parser.parseStringPromise(documentXml);
    
    const paragraphs = doc['w:document']?.['w:body']?.['w:p'];
    if (!paragraphs) return [];
    
    const paraArray = Array.isArray(paragraphs) ? paragraphs : [paragraphs];
    
    const items: ExtractedItem[] = [];
    
    // 章节计数器 [一级, 二级, 三级, 四级]
    // 用于自动生成章节号
    const counters = [0, 0, 0, 0, 0, 0];
    
    // 跟踪当前章节号
    let currentClauseNumber = '';
    
    for (const para of paraArray) {
      // 提取纯文本
      const text = extractTextFromPara(para);
      if (!text || text.length < 2) continue;
      
      // 检查样式
      const pPr = para['w:pPr'];
      const pStyle = pPr?.['w:pStyle']?.['$']?.['w:val'];
      
      // 判断是否是标题及层级（1-based）
      let headingLevel = -1;
      if (pStyle) {
        if (pStyle.startsWith('Heading')) {
          const match = pStyle.match(/Heading(\d+)/);
          if (match) headingLevel = parseInt(match[1]); // 1, 2, 3...
        } else if (pStyle.startsWith('heading')) {
          const match = pStyle.match(/heading(\d+)/i);
          if (match) headingLevel = parseInt(match[1]);
        }
      }
      
      // 尝试从文本本身提取章节号（如 "1. Scope of Contract" 或 "3.7.1 Title"）
      // 优先使用文本中的章节号
      const clauseMatch = text.match(/^(\d+(?:\.\d+)*)(?:\s+|\t+|[.):\s])(.+)$/);
      
      if (headingLevel > 0) {
        // 是标题样式
        let finalClauseNumber = '';
        let finalLevel = headingLevel;
        
        if (clauseMatch && isValidClauseFormat(clauseMatch[1])) {
          // 文本中有有效的章节号，使用它
          finalClauseNumber = clauseMatch[1];
          // 根据章节号深度确定level
          finalLevel = finalClauseNumber.split('.').length;
          
          // 同步计数器
          const numParts = finalClauseNumber.split('.').map(Number);
          for (let i = 0; i < numParts.length; i++) {
            counters[i] = numParts[i];
          }
          for (let i = numParts.length; i < counters.length; i++) {
            counters[i] = 0;
          }
        } else {
          // 文本中没有章节号，根据样式自动生成
          const styleIndex = headingLevel - 1; // 0-based index for counters
          counters[styleIndex]++;
          // 重置更深级别
          for (let i = styleIndex + 1; i < counters.length; i++) {
            counters[i] = 0;
          }
          
          // 构建章节号
          finalClauseNumber = buildClauseNumber(counters, styleIndex);
        }
        
        currentClauseNumber = finalClauseNumber;
        
        // 提取标题内容（如果文本中有章节号则去除，否则用原文本）
        const content = clauseMatch ? clauseMatch[2].trim() : text.trim();
        
        items.push({
          clause_number: finalClauseNumber,
          level: finalLevel,
          type: 'Heading',
          content: content
        });
        
      } else if (clauseMatch && isValidClauseFormat(clauseMatch[1])) {
        // 文本本身包含章节号格式，但没有Heading样式
        // 这种情况也作为标题处理
        const clauseNum = clauseMatch[1];
        const depth = clauseNum.split('.').length;
        
        // 同步计数器
        const numParts = clauseNum.split('.').map(Number);
        for (let i = 0; i < numParts.length; i++) {
          counters[i] = numParts[i];
        }
        for (let i = numParts.length; i < counters.length; i++) {
          counters[i] = 0;
        }
        
        currentClauseNumber = clauseNum;
        
        items.push({
          clause_number: clauseNum,
          level: depth,
          type: 'Heading',
          content: clauseMatch[2].trim()
        });
        
      } else if (isLikelyHeading(text)) {
        // 没有章节号格式，但文本看起来像标题（全大写等）
        // 使用样式或默认作为一级标题
        const styleIndex = Math.max(0, headingLevel - 1);
        counters[styleIndex]++;
        for (let i = styleIndex + 1; i < counters.length; i++) {
          counters[i] = 0;
        }
        
        const clauseNum = buildClauseNumber(counters, styleIndex);
        currentClauseNumber = clauseNum;
        
        items.push({
          clause_number: clauseNum,
          level: styleIndex + 1,
          type: 'Heading',
          content: text.trim()
        });
        
      } else {
        // 普通内容
        items.push({
          clause_number: '',  // 内容没有独立章节号
          level: 0,
          type: 'Content',
          content: text.trim()
        });
      }
    }
    
    console.log(`[TenderProcessor] 从DOCX提取了 ${items.length} 个条目`);
    items.slice(0, 20).forEach((item, i) => {
      const clause = item.clause_number || '(无)';
      console.log(`  ${i+1}. [${clause}] L${item.level} ${item.type}: ${item.content.substring(0, 50)}`);
    });
    
    return items;
    
  } catch (error: any) {
    console.error('[TenderProcessor] Docx结构化提取失败:', error.message);
    // 回退到mammoth
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return parseStructuredContent(result.value || '');
  }
}

/**
 * 从段落提取纯文本
 */
function extractTextFromPara(para: any): string {
  const textNodes = para['w:r'];
  if (!textNodes) return '';
  
  let text = '';
  const textArray = Array.isArray(textNodes) ? textNodes : [textNodes];
  for (const run of textArray) {
    if (run['w:t']) {
      text += typeof run['w:t'] === 'string' ? run['w:t'] : run['w:t']['_'] || '';
    }
  }
  
  return text.trim();
}

/**
 * 构建章节号
 */
function buildClauseNumber(counters: number[], maxLevel: number): string {
  const parts = [];
  for (let i = 0; i <= maxLevel; i++) {
    if (counters[i] > 0) {
      parts.push(counters[i]);
    }
  }
  return parts.join('.');
}

/**
 * 判断文本是否可能是标题（即使没有章节号格式）
 * 特征：全大写、长度适中等
 */
function isLikelyHeading(text: string): boolean {
  // 检查是否全部大写（忽略标点和空格）
  const lettersOnly = text.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length > 10 && lettersOnly === lettersOnly.toUpperCase()) {
    return true;
  }
  
  // 检查是否以特定关键词开头
  const headingKeywords = [
    'LIST OF',
    'ACCEPTANCE',
    'PAYMENT',
    'COMPLIANCE',
    'EVALUATION',
    'DELIVERY AND INSTALLATION',
    'SCOPE OF CONTRACT',
    'GENERAL REQUIREMENTS',
    'BUSINESS REQUIREMENTS',
    'TECHNICAL SPECIFICATIONS',
    'WARRANTY',
    'PROJECT DOCUMENTATION',
    'WORKPLACE SAFETY',
    'COST BREAKDOWN'
  ];
  
  const upperText = text.toUpperCase();
  for (const keyword of headingKeywords) {
    if (upperText.startsWith(keyword)) {
      return true;
    }
  }
  
  return false;
}

/**
 * 检查是否是有效的章节号格式
 */
function isValidClauseFormat(clauseNum: string): boolean {
  if (!clauseNum) return false;
  
  // 格式：数字.数字.数字...
  const parts = clauseNum.split('.');
  
  // 每个部分都应该是正整数
  if (parts.some(p => !/^\d+$/.test(p) || parseInt(p) <= 0)) return false;
  
  // 最多4级
  if (parts.length > 4) return false;
  
  return true;
}

/**
 * 从纯文本解析结构化内容
 */
function parseStructuredContent(content: string): ExtractedItem[] {
  const lines = content.split('\n');
  const items: ExtractedItem[] = [];
  
  // 章节计数器
  const counters = [0, 0, 0, 0, 0, 0];
  
  // 匹配章节号的正则（从具体到一般）
  // level = 章节号深度 (1=一级如"1", 2=二级如"1.1", 3=三级如"1.1.1")
  const patterns = [
    { regex: /^(\d+)\.(\d+)\.(\d+)\.(\d+)[:.\s]+(.+)$/, depth: 4 },
    { regex: /^(\d+)\.(\d+)\.(\d+)[:.\s]+(.+)$/, depth: 3 },
    { regex: /^(\d+)\.(\d+)[:.\s]+(.+)$/, depth: 2 },
    { regex: /^(\d+)[:.\s]+(.+)$/, depth: 1 },
  ];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length < 2) continue;
    
    let matched = false;
    
    for (const pattern of patterns) {
      const match = trimmed.match(pattern.regex);
      if (match) {
        const clauseNum = match.slice(1, -1).join('.');
        const content = match[match.length - 1].trim();
        
        // 同步计数器
        const numParts = clauseNum.split('.').map(Number);
        for (let i = 0; i < numParts.length; i++) {
          counters[i] = numParts[i];
        }
        for (let i = numParts.length; i < counters.length; i++) {
          counters[i] = 0;
        }
        
        items.push({
          clause_number: clauseNum,
          level: pattern.depth,
          type: 'Heading',
          content
        });
        
        matched = true;
        break;
      }
    }
    
    if (!matched) {
      // 作为内容行
      items.push({
        clause_number: '',
        level: 0,
        type: 'Content',
        content: trimmed
      });
    }
  }
  
  return items;
}

/**
 * 从提取的条目构建树形结构
 * 按数字顺序排序章节
 */
function buildTreeFromExtractedItems(items: ExtractedItem[]): any[] {
  // 只取标题项，按章节号数字排序
  const headingItems = items
    .filter(i => i.type === 'Heading')
    .sort((a, b) => compareClauseNumbers(a.clause_number, b.clause_number));
  
  const tree: any[] = [];
  const stack: any[] = [];
  
  for (const item of headingItems) {
    // 树层级 = level - 1 (0-based)
    const treeLevel = Math.max(0, item.level - 1);
    
    const node = {
      id: uuidv4(),
      clause_number: item.clause_number,
      title: item.content,
      level: treeLevel,
      original_level: item.level,
      content_type: 'heading',
      children: []
    };
    
    // 找到父节点
    while (stack.length > 0 && stack[stack.length - 1].level >= treeLevel) {
      stack.pop();
    }
    
    if (stack.length === 0) {
      tree.push(node);
    } else {
      stack[stack.length - 1].children.push(node);
    }
    
    stack.push({ ...node, level: treeLevel });
  }
  
  return tree;
}

/**
 * 创建默认结构
 */
function createDefaultStructure(): any[] {
  return [{
    id: uuidv4(),
    clause_number: '1',
    title: 'Document Content',
    level: 0,
    content_type: 'heading',
    children: []
  }];
}

/**
 * 调用OpenClaw进行翻译（单个文本）
 * 使用安防专家背景进行专业翻译
 */
async function translateWithOpenClaw(text: string): Promise<string> {
  if (!text || text.trim().length === 0) {
    return '';
  }
  
  // 限制文本长度，避免超长请求
  const maxLength = 3000;
  const truncatedText = text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  
  const TRANSLATION_PROMPT = `你是一位资深的安防行业专家，精通英文到中文的技术文档翻译。

【翻译要求】
1. 准确翻译安防监控行业的专业术语，如：
   - Camera → 摄像机/摄像头
   - Resolution → 分辨率
   - PTZ → 云台/球机
   - NVR → 网络录像机
   - Lens → 镜头
   - IR → 红外
   - WDR → 宽动态
   - IP Rating → 防护等级
   
2. 保持技术规格的准确性，数字和单位不翻译
3. 保持原文的语气和专业度
4. 确保中文表达通顺、专业

请翻译以下内容，只返回翻译后的中文，不要添加解释：

原文："""${truncatedText}"""

中文翻译：`;

  try {
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'user', content: TRANSLATION_PROMPT }
        ],
        temperature: 0.3,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: REQUEST_TIMEOUT
      }
    );
    
    const translation = response.data.choices?.[0]?.message?.content?.trim() || '';
    // 移除可能的引号
    return translation.replace(/^["']|["']$/g, '');
  } catch (error: any) {
    console.error('[Translation] OpenClaw翻译失败:', error.message);
    // 如果是超时错误，特别标记
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      console.error('[Translation] 请求超时，返回原文');
    }
    return text; // 失败时返回原文
  }
}

/**
 * 批量翻译多个短文本 - 优化版
 * 精简prompt减少模型推理时间
 */
async function translateBatchWithOpenClaw(items: ExtractedItem[]): Promise<Map<number, string>> {
  if (!items || items.length === 0) {
    return new Map();
  }
  
  const results = new Map<number, string>();
  
  // 构建批量翻译提示 - 精简版prompt加快推理
  const textsToTranslate = items.map((item, idx) => 
    `[${idx + 1}]${item.content.substring(0, 600)}`
  ).join('\n');
  
  // 精简prompt，减少token和推理时间
  const BATCH_PROMPT = `Translate the following ${items.length} tender document entries from English to Chinese. Maintain the [number] format.

Rules:
- Camera→摄像机, Resolution→分辨率, PTZ→云台, NVR→网络录像机
- Keep numbers and units unchanged
- Return format: [1]中文 [2]中文 ...

Input:
${textsToTranslate}

Output:`;

  try {
    const startTime = Date.now();
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'user', content: BATCH_PROMPT }
        ],
        temperature: 0.1,  // 降低temperature减少随机性，加快响应
        max_tokens: 3000   // 减少token限制
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: REQUEST_TIMEOUT
      }
    );
    
    const apiTime = Date.now() - startTime;
    const content = response.data.choices?.[0]?.message?.content?.trim() || '';
    
    // 解析返回结果 [编号]翻译内容
    const regex = /\[(\d+)\]([^\[]*)/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const idx = parseInt(match[1]) - 1;
      const translatedText = match[2].trim();
      if (idx >= 0 && idx < items.length && translatedText) {
        results.set(idx, translatedText);
      }
    }
    
    // 对于未解析到的条目，使用原文
    for (let i = 0; i < items.length; i++) {
      if (!results.has(i)) {
        results.set(i, items[i].content);
      }
    }
    
    console.log(`[Translation] 批量翻译 ${items.length}条，API耗时 ${apiTime}ms`);
    return results;
  } catch (error: any) {
    console.error('[Translation] 批量翻译失败:', error.message);
    // 失败时返回原文
    for (let i = 0; i < items.length; i++) {
      results.set(i, items[i].content);
    }
    return results;
  }
}

/**
 * 批量翻译内容 - 极速版
 * 优化策略：大批次合并 + 高并发 + 精简Prompt
 */
export async function batchTranslateWithProgress(
  items: ExtractedItem[],
  onProgress?: TranslationProgressCallback
): Promise<ExtractedItem[]> {
  const total = items.length;
  const results: ExtractedItem[] = new Array(total);
  let completedCount = 0;
  const startTime = Date.now();
  
  console.log(`[Translation] 开始极速翻译 ${total} 个条目，批次 ${BATCH_ITEMS_COUNT}条 x ${BATCH_CONCURRENCY}并发...`);
  
  // 更新进度的辅助函数
  const updateProgress = (item: ExtractedItem, count: number = 1) => {
    completedCount += count;
    if (onProgress) {
      onProgress(completedCount, total, item.content.substring(0, 50));
    }
    if (completedCount % 20 === 0 || completedCount >= total) {
      const elapsed = (Date.now() - startTime) / 1000;
      const speed = completedCount / elapsed;
      console.log(`[Translation] 进度: ${completedCount}/${total} (${Math.round(completedCount/total*100)}%), 速度: ${speed.toFixed(1)}条/秒`);
    }
  };
  
  // 将所有条目分组（每批BATCH_ITEMS_COUNT条）
  const batches: ExtractedItem[][] = [];
  for (let i = 0; i < items.length; i += BATCH_ITEMS_COUNT) {
    batches.push(items.slice(i, i + BATCH_ITEMS_COUNT));
  }
  
  console.log(`[Translation] 分为 ${batches.length} 个批次`);
  
  // 并发处理批次
  for (let i = 0; i < batches.length; i += BATCH_CONCURRENCY) {
    const currentBatches = batches.slice(i, i + BATCH_CONCURRENCY);
    const batchStartIdx = i;
    
    const promises = currentBatches.map(async (batch, batchIdx) => {
      const globalBatchIdx = batchStartIdx + batchIdx;
      
      try {
        // 所有文本都使用批量翻译（包括长文本，但会被截断）
        const translations = await translateBatchWithOpenClaw(batch);
        
        // 保存结果
        for (let j = 0; j < batch.length; j++) {
          const itemIndex = globalBatchIdx * BATCH_ITEMS_COUNT + j;
          if (itemIndex < total) {
            results[itemIndex] = {
              ...items[itemIndex],
              content_chinese: translations.get(j) || items[itemIndex].content,
              translation_status: 'completed'
            };
          }
        }
        
        updateProgress(batch[0], batch.length);
        
      } catch (error: any) {
        console.error(`[Translation] 批次 ${globalBatchIdx + 1} 失败:`, error.message);
        // 失败时返回原文
        for (let j = 0; j < batch.length; j++) {
          const itemIndex = globalBatchIdx * BATCH_ITEMS_COUNT + j;
          if (itemIndex < total) {
            results[itemIndex] = {
              ...items[itemIndex],
              content_chinese: items[itemIndex].content,
              translation_status: 'error'
            };
          }
        }
        updateProgress(batch[0], batch.length);
      }
    });
    
    await Promise.all(promises);
    
    // 极短延迟
    if (i + BATCH_CONCURRENCY < batches.length) {
      await delay(BATCH_DELAY);
    }
  }
  
  const totalTime = (Date.now() - startTime) / 1000;
  console.log(`[Translation] 翻译完成: ${completedCount}/${total}, 总耗时: ${totalTime.toFixed(2)}秒`);
  return results;
}

/**
 * 生成文档概括
 * 使用OpenClaw分析整个文档内容
 */
export async function generateDocumentSummary(items: ExtractedItem[]): Promise<string> {
  // 提取所有内容用于分析
  const allContent = items
    .filter(i => i.content && i.content.length > 10)
    .map(i => i.content)
    .join('\n\n');
  
  // 截取前8000字符作为分析内容（避免过长）
  const analysisContent = allContent.substring(0, 8000);
  
  const SUMMARY_PROMPT = `你是一位资深的安防行业专家，正在分析一份项目标书文档。

【任务】
请根据以下标书内容，生成一份简洁的项目概况摘要，包括：

1. **项目概述**：这是什么类型的项目？主要目标是什么？
2. **产品需求**：需要哪些主要产品（如摄像机、录像机、显示器等）？
3. **技术要求**：关键技术规格和要求
4. **服务要求**：安装、培训、售后等服务需求
5. **供应商要求**：对投标商的资质和能力要求

请用中文输出，格式清晰，便于快速阅读。控制在300-500字。

【标书内容】
${analysisContent}

【项目概况】`;

  try {
    const response = await axios.post(
      `${OPENCLAW_URL}/v1/chat/completions`,
      {
        model: 'openclaw:main',
        messages: [
          { role: 'user', content: SUMMARY_PROMPT }
        ],
        temperature: 0.3,
        max_tokens: 1500
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENCLAW_TOKEN}`,
          'Content-Type': 'application/json'
        },
        timeout: 120000
      }
    );
    
    return response.data.choices?.[0]?.message?.content?.trim() || '';
  } catch (error: any) {
    console.error('[Summary] OpenClaw概括生成失败:', error.message);
    return '项目概况生成失败，请查看原始文档内容。';
  }
}

/**
 * 提取段落
 */
export async function extractParagraphs(
  filePath: string, 
  structure: { clause_number: string; title: string; level: number },
  fileType: string
): Promise<Array<{ clause_number: string; content: string; level: number }>> {
  
  // 提取完整结构化文档
  const allItems = await extractStructuredDocument(filePath, fileType);
  
  const parentClause = structure.clause_number || '';
  const parentParts = parentClause.split('.').map(Number);
  const parentDepth = parentParts.length;
  
  const paragraphs: Array<{ clause_number: string; content: string; level: number }> = [];
  
  // 找到当前章节的起始位置
  let startIdx = -1;
  for (let i = 0; i < allItems.length; i++) {
    const item = allItems[i];
    if (item.type === 'Heading' && item.clause_number === parentClause) {
      startIdx = i + 1;
      break;
    }
  }
  
  if (startIdx === -1) return [];
  
  // 收集该章节下的所有内容
  for (let i = startIdx; i < allItems.length; i++) {
    const item = allItems[i];
    
    if (item.type === 'Heading') {
      const itemParts = item.clause_number.split('.').map(Number);
      
      // 如果遇到同级或更高级的章节，停止
      if (itemParts.length <= parentDepth) {
        break;
      }
      
      // 子章节
      paragraphs.push({
        clause_number: item.clause_number,
        content: item.content,
        level: item.level
      });
      
    } else {
      // 内容项
      paragraphs.push({
        clause_number: '',
        content: item.content,
        level: 0
      });
    }
  }
  
  return paragraphs;
}

/**
 * 提取完整内容（用于导出）
 */
export async function extractFullDocumentContent(
  filePath: string, 
  fileType: string
): Promise<ExtractedItem[]> {
  return await extractStructuredDocument(filePath, fileType);
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
