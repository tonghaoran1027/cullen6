import express from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import { parseFile, extractKeyInfo } from '../services/fileParser';
import { authenticateToken } from './auth';

const router = express.Router();

// 添加认证中间件
router.use(authenticateToken);

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../../uploads');
fs.mkdir(uploadDir, { recursive: true }).catch(() => {});

// 配置 multer
const storage = multer.memoryStorage(); // 使用内存存储，便于直接处理

const fileFilter = (req: any, file: any, cb: any) => {
  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/plain',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/bmp',
    'image/tiff',
  ];

  const allowedExts = ['.pdf', '.docx', '.xlsx', '.xls', '.txt', '.csv', '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff'];

  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedTypes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`不支持的文件类型: ${file.mimetype}`), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
    files: 5, // 最多5个文件
  },
});

// 文件上传接口
router.post('/', upload.array('files', 5), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        error: '请选择要上传的文件',
      });
    }

    const results = [];

    for (const file of files) {
      try {
        // 解析文件
        const parsedDoc = await parseFile(file.buffer, file.originalname, file.mimetype);

        // 提取关键信息
        const keyInfo = extractKeyInfo(parsedDoc);

        // 保存文件到磁盘（可选）
        const fileId = uuidv4();
        const savedFilename = `${fileId}_${file.originalname}`;
        const filePath = path.join(uploadDir, savedFilename);
        await fs.writeFile(filePath, file.buffer);

        results.push({
          id: fileId,
          filename: file.originalname,
          size: file.size,
          type: file.mimetype,
          parsed: {
            text: parsedDoc.text.substring(0, 5000), // 限制返回文本长度
            metadata: parsedDoc.metadata,
            keyInfo,
          },
        });
      } catch (parseError: any) {
        results.push({
          filename: file.originalname,
          size: file.size,
          error: parseError.message || '解析失败',
        });
      }
    }

    res.json({
      success: true,
      data: {
        files: results,
        total: files.length,
        success: results.filter((r: any) => !r.error).length,
      },
    });
  } catch (error: any) {
    console.error('文件上传失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '文件上传失败',
    });
  }
});

// 错误处理中间件
router.use((error: any, req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: '文件大小超过限制（最大50MB）',
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: '文件数量超过限制（最多5个）',
      });
    }
  }

  res.status(500).json({
    success: false,
    error: error.message || '上传失败',
  });
});

export default router;
