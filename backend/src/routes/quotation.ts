import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../models/database';
import { generateQuotation } from '../services/productMatcher';

const router = express.Router();

// 获取配单列表
router.get('/', async (req, res) => {
  try {
    const db = getDb();
    const { conversationId, page = 1, limit = 10 } = req.query;

    let query = 'SELECT * FROM quotations';
    const params: any[] = [];

    if (conversationId) {
      query += ' WHERE conversation_id = ?';
      params.push(conversationId);
    }

    query += ' ORDER BY created_at DESC';

    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit as string), offset);

    const quotations = await db.all(query, params);

    // 解析JSON字段
    const parsedQuotations = quotations.map((q: any) => ({
      ...q,
      products: q.products ? JSON.parse(q.products) : [],
      deviation_analysis: q.deviation_analysis ? JSON.parse(q.deviation_analysis) : [],
    }));

    res.json({
      success: true,
      data: parsedQuotations,
    });
  } catch (error) {
    console.error('获取配单列表失败:', error);
    res.status(500).json({ success: false, error: '获取配单列表失败' });
  }
});

// 获取配单详情
router.get('/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;

    const quotation = await db.get('SELECT * FROM quotations WHERE id = ?', id);

    if (!quotation) {
      return res.status(404).json({ success: false, error: '配单不存在' });
    }

    res.json({
      success: true,
      data: {
        ...quotation,
        products: quotation.products ? JSON.parse(quotation.products) : [],
        deviation_analysis: quotation.deviation_analysis ? JSON.parse(quotation.deviation_analysis) : [],
      },
    });
  } catch (error) {
    console.error('获取配单详情失败:', error);
    res.status(500).json({ success: false, error: '获取配单详情失败' });
  }
});

// 创建配单
router.post('/', async (req, res) => {
  try {
    const { conversationId, requirements } = req.body;

    // 生成配单
    const quotation = await generateQuotation(requirements);

    // 保存到数据库
    const id = uuidv4();
    const db = getDb();

    await db.run(
      `INSERT INTO quotations (id, conversation_id, title, products, total_price, deviation_analysis, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        conversationId,
        `${requirements.projectType || '项目'}配单方案`,
        JSON.stringify(quotation.products),
        quotation.totalPrice,
        JSON.stringify(quotation.products.map((p: any) => ({
          model: p.model,
          deviation: p.deviation,
          note: p.deviationNote,
        }))),
        'draft',
      ]
    );

    res.json({
      success: true,
      data: {
        ...quotation,
        id, // 使用数据库生成的 id 覆盖
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('创建配单失败:', error);
    res.status(500).json({ success: false, error: '创建配单失败' });
  }
});

// 导出配单（Excel格式）
router.get('/:id/export', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const { format = 'json' } = req.query;

    const quotation = await db.get('SELECT * FROM quotations WHERE id = ?', id);

    if (!quotation) {
      return res.status(404).json({ success: false, error: '配单不存在' });
    }

    const products = quotation.products ? JSON.parse(quotation.products) : [];

    if (format === 'excel') {
      // 生成Excel数据
      const XLSX = await import('xlsx');

      const worksheetData = [
        ['Cullen6 用功小子 - 配单方案'],
        [''],
        ['项目名称', quotation.title],
        ['生成时间', quotation.created_at],
        ['总价', `¥${quotation.total_price?.toLocaleString()}`],
        [''],
        ['序号', '产品类目', '部署位置', '产品型号', '品牌', '规格参数', '数量', '单价', '小计', '偏离情况', '备注'],
        ...products.map((p: any, index: number) => [
          index + 1,
          p.category,
          p.location,
          p.model,
          p.brand,
          p.specs,
          p.quantity,
          `¥${p.unitPrice}`,
          `¥${p.totalPrice}`,
          p.deviation,
          p.deviationNote,
        ]),
        [''],
        ['', '', '', '', '', '', '', '合计', `¥${quotation.total_price?.toLocaleString()}`, '', ''],
      ];

      const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, '配单方案');

      // 设置列宽
      const wscols = [
        { wch: 6 },   // 序号
        { wch: 12 },  // 产品类目
        { wch: 12 },  // 部署位置
        { wch: 25 },  // 产品型号
        { wch: 10 },  // 品牌
        { wch: 30 },  // 规格参数
        { wch: 8 },   // 数量
        { wch: 10 },  // 单价
        { wch: 10 },  // 小计
        { wch: 10 },  // 偏离情况
        { wch: 20 },  // 备注
      ];
      worksheet['!cols'] = wscols;

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${quotation.title}.xlsx"`);
      res.send(buffer);
    } else {
      // JSON格式
      res.json({
        success: true,
        data: {
          ...quotation,
          products: quotation.products ? JSON.parse(quotation.products) : [],
          deviation_analysis: quotation.deviation_analysis ? JSON.parse(quotation.deviation_analysis) : [],
        },
      });
    }
  } catch (error) {
    console.error('导出配单失败:', error);
    res.status(500).json({ success: false, error: '导出配单失败' });
  }
});

// 更新配单
router.put('/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const { products, status } = req.body;

    const updates: string[] = [];
    const params: any[] = [];

    if (products) {
      updates.push('products = ?');
      params.push(JSON.stringify(products));
    }

    if (status) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, error: '没有要更新的字段' });
    }

    params.push(id);

    await db.run(
      `UPDATE quotations SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      params
    );

    res.json({ success: true });
  } catch (error) {
    console.error('更新配单失败:', error);
    res.status(500).json({ success: false, error: '更新配单失败' });
  }
});

// 删除配单
router.delete('/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;

    await db.run('DELETE FROM quotations WHERE id = ?', id);

    res.json({ success: true });
  } catch (error) {
    console.error('删除配单失败:', error);
    res.status(500).json({ success: false, error: '删除配单失败' });
  }
});

export default router;
