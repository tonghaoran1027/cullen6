import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database';
import { authenticateToken } from './auth';
import { 
  analyzeDocumentStructure, 
  extractParagraphs, 
  extractFullDocumentContent,
  batchTranslateWithProgress,
  generateDocumentSummary,
  type ExtractedItem,
  type TranslationProgressCallback
} from '../services/tenderProcessor';

// 章节号数字排序比较函数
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

// 存储翻译进度（内存存储，重启后清空）
const translationProgress = new Map<string, {
  current: number;
  total: number;
  item: string;
  status: 'processing' | 'completed' | 'error';
  summary?: string;
}>();

const router = Router();

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../../uploads/tenders');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 配置multer存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// 文件过滤
const fileFilter = (req: any, file: any, cb: any) => {
  const allowedTypes = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt', '.csv'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('不支持的文件格式，请上传 PDF、Word 或 Excel 文件'), false);
  }
};

const upload = multer({ 
  storage, 
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB限制
});

/**
 * 上传标书文件
 * POST /api/tender/upload
 */
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: '请上传文件' });
    }

    const db = getDb();
    const documentId = uuidv4();
    const userId = (req as any).userId;

    await db.run(
      `INSERT INTO tender_documents (id, user_id, original_filename, stored_filename, file_path, file_type, file_size, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        documentId,
        userId,
        req.file.originalname,
        req.file.filename,
        req.file.path,
        path.extname(req.file.originalname).toLowerCase(),
        req.file.size,
        'uploaded'
      ]
    );

    res.json({
      success: true,
      data: {
        id: documentId,
        original_filename: req.file.originalname,
        file_type: path.extname(req.file.originalname).toLowerCase(),
        file_size: req.file.size,
        status: 'uploaded',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error('上传标书文件失败:', error);
    res.status(500).json({ success: false, error: error.message || '上传失败' });
  }
});

/**
 * 分析标书文档结构
 * POST /api/tender/analyze/:documentId
 */
router.post('/analyze/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const db = getDb();
    const userId = (req as any).userId;

    // 获取文档信息
    const document = await db.get(
      'SELECT * FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    // 更新状态为分析中
    await db.run(
      "UPDATE tender_documents SET status = 'analyzing', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [documentId]
    );

    // 调用OpenClaw分析文档结构
    const structure = await analyzeDocumentStructure(document.file_path, document.file_type);

    // 保存文档结构
    await db.run('BEGIN TRANSACTION');
    try {
      // 清除旧结构
      await db.run('DELETE FROM tender_structure WHERE document_id = ?', [documentId]);

      // 保存新结构
      const saveStructure = async (items: any[], parentId: string | null = null) => {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const structureId = uuidv4();
          
          await db.run(
            `INSERT INTO tender_structure (id, document_id, parent_id, clause_number, title, level, content_type, page_number, is_selected)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              structureId,
              documentId,
              parentId,
              item.clause_number || null,
              item.title,
              item.level || 0,
              item.content_type || 'heading',
              item.page_number || null,
              0
            ]
          );

          if (item.children && item.children.length > 0) {
            await saveStructure(item.children, structureId);
          }
        }
      };

      await saveStructure(structure);

      // 更新文档状态
      await db.run(
        `UPDATE tender_documents SET status = 'analyzed', structure_analysis = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [JSON.stringify(structure), documentId]
      );

      await db.run('COMMIT');

      res.json({
        success: true,
        data: {
          documentId,
          structure,
          status: 'analyzed'
        }
      });
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }
  } catch (error: any) {
    console.error('分析文档结构失败:', error);
    
    // 更新错误状态
    const db = getDb();
    await db.run(
      `UPDATE tender_documents SET status = 'error', error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [error.message, req.params.documentId]
    );

    res.status(500).json({ success: false, error: error.message || '分析失败' });
  }
});

/**
 * 获取文档结构
 * GET /api/tender/structure/:documentId
 */
router.get('/structure/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const db = getDb();
    const userId = (req as any).userId;

    // 验证文档所有权
    const document = await db.get(
      'SELECT id FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    // 获取所有结构项
    const structures = await db.all(
      'SELECT * FROM tender_structure WHERE document_id = ?',
      [documentId]
    );

    // 按章节号数字排序（不是字符串排序）
    structures.sort((a: any, b: any) => {
      return compareClauseNumbers(a.clause_number || '', b.clause_number || '');
    });

    // 构建树形结构
    const buildTree = (items: any[], parentId: string | null = null): any[] => {
      return items
        .filter(item => item.parent_id === parentId)
        .map(item => ({
          ...item,
          is_selected: !!item.is_selected,
          children: buildTree(items, item.id)
        }));
    };

    const tree = buildTree(structures);

    res.json({
      success: true,
      data: tree
    });
  } catch (error: any) {
    console.error('获取文档结构失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 更新选择的范围
 * POST /api/tender/select/:documentId
 * 
 * 支持全选：selectedIds: ["all"]
 */
router.post('/select/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const { selectedIds } = req.body;
    const db = getDb();
    const userId = (req as any).userId;

    // 验证文档所有权
    const document = await db.get(
      'SELECT id FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    // 重置所有选择
    await db.run(
      'UPDATE tender_structure SET is_selected = 0 WHERE document_id = ?',
      [documentId]
    );

    // 处理全选
    if (selectedIds && selectedIds.length === 1 && selectedIds[0] === 'all') {
      await db.run(
        'UPDATE tender_structure SET is_selected = 1 WHERE document_id = ?',
        [documentId]
      );
      
      const countResult = await db.get(
        'SELECT COUNT(*) as count FROM tender_structure WHERE document_id = ?',
        [documentId]
      );
      
      return res.json({
        success: true,
        data: { selectedCount: countResult.count, mode: 'all' }
      });
    }

    // 更新选中的项
    if (selectedIds && selectedIds.length > 0) {
      const placeholders = selectedIds.map(() => '?').join(',');
      await db.run(
        `UPDATE tender_structure SET is_selected = 1 WHERE id IN (${placeholders}) AND document_id = ?`,
        [...selectedIds, documentId]
      );
    }

    res.json({
      success: true,
      data: { selectedCount: selectedIds?.length || 0 }
    });
  } catch (error: any) {
    console.error('更新选择范围失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取翻译进度
 * GET /api/tender/progress/:documentId
 */
router.get('/progress/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const progress = translationProgress.get(documentId);
    
    if (!progress) {
      return res.json({
        success: true,
        data: { status: 'not_found', current: 0, total: 0, item: '' }
      });
    }
    
    res.json({
      success: true,
      data: progress
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 提取并翻译内容
 * POST /api/tender/extract/:documentId
 * 
 * 提取逻辑：
 * 1. 提取完整文档结构（标题+内容）
 * 2. 调用OpenClaw进行翻译
 * 3. 生成文档概括
 * 4. 保存结果到数据库
 */
router.post('/extract/:documentId', authenticateToken, async (req, res) => {
  const { documentId } = req.params;
  const db = getDb();
  const userId = (req as any).userId;

  try {
    // 验证文档所有权
    const document = await db.get(
      'SELECT * FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    // 更新状态为提取中
    await db.run(
      "UPDATE tender_documents SET status = 'extracting', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [documentId]
    );

    // 获取选中的结构项
    const selectedStructures = await db.all(
      `SELECT * FROM tender_structure WHERE document_id = ? AND is_selected = 1`,
      [documentId]
    );
    
    // 按章节号数字排序
    selectedStructures.sort((a: any, b: any) => {
      return compareClauseNumbers(a.clause_number || '', b.clause_number || '');
    });

    if (selectedStructures.length === 0) {
      return res.status(400).json({ success: false, error: '请先选择要提取的内容范围' });
    }

    // 清除旧提取数据
    await db.run('DELETE FROM tender_extractions WHERE document_id = ?', [documentId]);

    // 提取完整文档内容
    const fullContent = await extractFullDocumentContent(document.file_path, document.file_type);
    console.log(`[TenderAPI] 提取完整文档内容: ${fullContent.length} 个条目`);

    // 获取用户选择的章节号集合
    const selectedClauseNumbers = new Set(selectedStructures.map((s: any) => s.clause_number).filter(Boolean));
    
    // 如果是全选，则包含所有内容
    const isSelectAll = selectedStructures.length === await db.get(
      'SELECT COUNT(*) as count FROM tender_structure WHERE document_id = ?',
      [documentId]
    ).then((r: any) => r.count);

    // 过滤需要提取的项
    const itemsToProcess: ExtractedItem[] = [];
    
    // 收集需要提取的章节号及其子章节
    const includeClauseSet = new Set<string>();
    for (const clause of selectedClauseNumbers) {
      includeClauseSet.add(clause);
      for (const item of fullContent) {
        if (item.type === 'Heading' && item.clause_number && item.clause_number.startsWith(clause + '.')) {
          includeClauseSet.add(item.clause_number);
        }
      }
    }

    // 遍历完整内容，提取符合范围的项
    for (const item of fullContent) {
      let shouldInclude = false;
      
      if (isSelectAll) {
        shouldInclude = true;
      } else if (item.type === 'Heading') {
        shouldInclude = includeClauseSet.has(item.clause_number);
      } else {
        shouldInclude = selectedClauseNumbers.size > 0;
      }

      if (shouldInclude) {
        itemsToProcess.push(item);
      }
    }

    console.log(`[TenderAPI] 需要处理 ${itemsToProcess.length} 个条目`);

    // 初始化进度
    translationProgress.set(documentId, {
      current: 0,
      total: itemsToProcess.length,
      item: '准备翻译...',
      status: 'processing'
    });

    // 立即返回响应，让前端开始轮询进度
    res.json({
      success: true,
      data: {
        documentId,
        status: 'processing',
        total: itemsToProcess.length
      }
    });

    // 在后台执行翻译
    (async () => {
      try {
        // 翻译内容
        const progressCallback: TranslationProgressCallback = (current, total, item) => {
          translationProgress.set(documentId, {
            current,
            total,
            item,
            status: 'processing'
          });
        };

        const translatedItems = await batchTranslateWithProgress(itemsToProcess, progressCallback);

        // 生成文档概括
        translationProgress.set(documentId, {
          current: itemsToProcess.length,
          total: itemsToProcess.length,
          item: '生成文档概括...',
          status: 'processing'
        });

        const summary = await generateDocumentSummary(translatedItems);

        // 保存到数据库
        let orderIndex = 0;
        for (const item of translatedItems) {
          const extractionId = uuidv4();
          await db.run(
            `INSERT INTO tender_extractions (id, document_id, structure_id, clause_number, level, content_original, content_chinese, translation_status, order_index)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              extractionId,
              documentId,
              null,
              item.clause_number || '',
              item.type === 'Heading' ? item.level : 0,
              item.content,
              item.content_chinese || item.content,
              'completed',
              orderIndex++
            ]
          );
        }

        // 保存文档概括（保存到文档记录中）
        await db.run(
          `UPDATE tender_documents SET status = 'completed', summary = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [summary, documentId]
        );

        // 更新进度为完成
        translationProgress.set(documentId, {
          current: itemsToProcess.length,
          total: itemsToProcess.length,
          item: '完成',
          status: 'completed',
          summary
        });

        console.log(`[TenderAPI] 翻译和概括完成: ${translatedItems.length} 条记录`);
      } catch (error: any) {
        console.error('[TenderAPI] 后台处理失败:', error);
        translationProgress.set(documentId, {
          current: 0,
          total: itemsToProcess.length,
          item: '处理失败: ' + error.message,
          status: 'error'
        });
        
        await db.run(
          `UPDATE tender_documents SET status = 'error', error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [error.message, documentId]
        );
      }
    })();

  } catch (error: any) {
    console.error('提取内容失败:', error);
    
    await db.run(
      `UPDATE tender_documents SET status = 'error', error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [error.message, documentId]
    );

    res.status(500).json({ success: false, error: error.message || '提取失败' });
  }
});

/**
 * 获取提取结果
 * GET /api/tender/extractions/:documentId
 */
router.get('/extractions/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const db = getDb();
    const userId = (req as any).userId;

    // 验证文档所有权
    const document = await db.get(
      'SELECT id, status, summary FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    const extractions = await db.all(
      `SELECT id, clause_number, level, content_original, content_chinese, translation_status, compliance, remarks
       FROM tender_extractions 
       WHERE document_id = ? 
       ORDER BY order_index`,
      [documentId]
    );

    res.json({
      success: true,
      data: {
        extractions,
        status: document.status,
        summary: document.summary || null
      }
    });
  } catch (error: any) {
    console.error('获取提取结果失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 导出CSV
 * GET /api/tender/export/:documentId
 * 
 * CSV格式：Clause,Level,Type,Content_Original,Content_Chinese,Compliance,Remarks
 * 参考标准答案格式：Section Number,Level,Type,Content (English)
 */
router.get('/export/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const db = getDb();
    const userId = (req as any).userId;

    // 验证文档所有权
    const document = await db.get(
      'SELECT original_filename FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    const extractions = await db.all(
      `SELECT clause_number, level, content_original, content_chinese, compliance, remarks
       FROM tender_extractions 
       WHERE document_id = ? 
       ORDER BY order_index`,
      [documentId]
    );

    // 生成CSV - 使用与标准答案兼容的格式
    // 标准格式: Section Number,Level,Type,Content (English)
    // 我们的扩展格式: Clause,Level,Type,Content_Original,Content_Chinese,Compliance,Remarks
    const csvHeader = 'Clause,Level,Type,Content_Original,Content_Chinese,Compliance,Remarks\n';
    const csvRows = extractions.map(row => {
      const clause = escapeCsv(row.clause_number || '');
      const level = row.level;
      // Type: Heading (标题) 或 Content (内容)
      // 如果 level=0 且没有章节号，则为 Content
      const type = (row.level === 0 && (!row.clause_number || row.clause_number === '')) ? 'Content' : 'Heading';
      const original = escapeCsv(row.content_original || '');
      const chinese = escapeCsv(row.content_chinese || '');
      const compliance = escapeCsv(row.compliance || '');
      const remarks = escapeCsv(row.remarks || '');
      return `${clause},${level},${type},"${original}","${chinese}","${compliance}","${remarks}"`;
    }).join('\n');

    const csv = csvHeader + csvRows;

    // 设置响应头
    const filename = `${path.basename(document.original_filename, path.extname(document.original_filename))}_extracted.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    // 添加BOM以支持Excel中文显示
    res.write('\uFEFF');
    res.end(csv);
  } catch (error: any) {
    console.error('导出CSV失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 获取用户标书列表
 * GET /api/tender/list
 */
router.get('/list', authenticateToken, async (req, res) => {
  try {
    const db = getDb();
    const userId = (req as any).userId;

    const documents = await db.all(
      `SELECT id, original_filename, file_type, file_size, status, created_at, updated_at
       FROM tender_documents 
       WHERE user_id = ? 
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json({
      success: true,
      data: documents
    });
  } catch (error: any) {
    console.error('获取标书列表失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * 删除标书
 * DELETE /api/tender/:documentId
 */
router.delete('/:documentId', authenticateToken, async (req, res) => {
  try {
    const { documentId } = req.params;
    const db = getDb();
    const userId = (req as any).userId;

    // 获取文件路径
    const document = await db.get(
      'SELECT file_path FROM tender_documents WHERE id = ? AND user_id = ?',
      [documentId, userId]
    );

    if (!document) {
      return res.status(404).json({ success: false, error: '文档不存在' });
    }

    // 删除数据库记录
    await db.run('DELETE FROM tender_documents WHERE id = ?', [documentId]);

    // 删除文件
    if (document.file_path && fs.existsSync(document.file_path)) {
      fs.unlinkSync(document.file_path);
    }

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error: any) {
    console.error('删除标书失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 辅助函数：CSV转义
function escapeCsv(str: string): string {
  if (!str) return '';
  return str
    .replace(/"/g, '""')
    .replace(/\n/g, ' ')
    .replace(/\r/g, ' ');
}

// 文档内容缓存
const documentContentCache = new Map<string, string>();

// 辅助函数：读取文档内容
async function readDocumentContent(filePath: string, fileType: string): Promise<string> {
  // 检查缓存
  if (documentContentCache.has(filePath)) {
    return documentContentCache.get(filePath)!;
  }

  let content = '';
  const ext = fileType.toLowerCase();

  try {
    if (ext === '.txt' || ext === '.csv') {
      content = fs.readFileSync(filePath, 'utf-8');
    } else if (ext === '.pdf') {
      const pdfParse = require('pdf-parse');
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(dataBuffer);
      content = data.text || '';
    } else if (ext === '.doc' || ext === '.docx') {
      const mammoth = require('mammoth');
      const result = await mammoth.extractRawText({ path: filePath });
      content = result.value || '';
    } else if (ext === '.xls' || ext === '.xlsx') {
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
      content = text;
    } else {
      content = fs.readFileSync(filePath, 'utf-8');
    }
  } catch (error: any) {
    console.error(`读取文档失败: ${filePath}`, error.message);
    content = '';
  }

  // 缓存内容
  documentContentCache.set(filePath, content);
  return content;
}

export default router;
