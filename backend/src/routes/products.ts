import express from 'express';
import { getDb } from '../models/database';
import { matchProductsAsync } from '../services/productMatcher';

const router = express.Router();

// 获取产品列表
router.get('/', async (req, res) => {
  try {
    const db = getDb();
    const {
      category,
      subcategory,
      brand,
      keyword,
      page = 1,
      limit = 20,
    } = req.query;

    let query = 'SELECT * FROM products WHERE 1=1';
    const params: any[] = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    if (subcategory) {
      query += ' AND subcategory = ?';
      params.push(subcategory);
    }

    if (brand) {
      query += ' AND brand = ?';
      params.push(brand);
    }

    if (keyword) {
      query += ' AND (name LIKE ? OR model LIKE ? OR description LIKE ?)';
      const likeKeyword = `%${keyword}%`;
      params.push(likeKeyword, likeKeyword, likeKeyword);
    }

    // 获取总数
    const countResult = await db.get(`SELECT COUNT(*) as total FROM (${query})`, params);
    const total = countResult.total;

    // 分页
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string);
    query += ' ORDER BY brand, category LIMIT ? OFFSET ?';
    params.push(parseInt(limit as string), offset);

    const products = await db.all(query, params);

    // 解析 specs JSON
    const parsedProducts = products.map((p: any) => ({
      ...p,
      specs: p.specs ? JSON.parse(p.specs) : {},
    }));

    res.json({
      success: true,
      data: {
        products: parsedProducts,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string)),
        },
      },
    });
  } catch (error) {
    console.error('获取产品列表失败:', error);
    res.status(500).json({ success: false, error: '获取产品列表失败' });
  }
});

// 获取产品详情
router.get('/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;

    const product = await db.get('SELECT * FROM products WHERE id = ?', id);

    if (!product) {
      return res.status(404).json({ success: false, error: '产品不存在' });
    }

    res.json({
      success: true,
      data: {
        ...product,
        specs: product.specs ? JSON.parse(product.specs) : {},
      },
    });
  } catch (error) {
    console.error('获取产品详情失败:', error);
    res.status(500).json({ success: false, error: '获取产品详情失败' });
  }
});

// 智能匹配产品
router.post('/match', async (req, res) => {
  try {
    const requirements = req.body;
    const { matched, recommendation } = await matchProductsAsync(requirements);

    res.json({
      success: true,
      data: {
        products: matched.slice(0, 10), // 返回前10个最佳匹配
        total: matched.length,
        recommendation,
      },
    });
  } catch (error) {
    console.error('产品匹配失败:', error);
    res.status(500).json({ success: false, error: '产品匹配失败' });
  }
});

// 获取产品类目
router.get('/categories/list', async (req, res) => {
  try {
    const db = getDb();

    const categories = await db.all(`
      SELECT 
        category,
        subcategory,
        COUNT(*) as count
      FROM products
      GROUP BY category, subcategory
      ORDER BY category, subcategory
    `);

    // 按类目分组
    const grouped: Record<string, { subcategories: string[]; count: number }> = {};
    categories.forEach((c: any) => {
      if (!grouped[c.category]) {
        grouped[c.category] = { subcategories: [], count: 0 };
      }
      grouped[c.category].subcategories.push(c.subcategory);
      grouped[c.category].count += c.count;
    });

    res.json({
      success: true,
      data: grouped,
    });
  } catch (error) {
    console.error('获取产品类目失败:', error);
    res.status(500).json({ success: false, error: '获取产品类目失败' });
  }
});

// 获取品牌列表
router.get('/brands/list', async (req, res) => {
  try {
    const db = getDb();

    const brands = await db.all(`
      SELECT 
        brand,
        COUNT(*) as count
      FROM products
      GROUP BY brand
      ORDER BY count DESC
    `);

    res.json({
      success: true,
      data: brands,
    });
  } catch (error) {
    console.error('获取品牌列表失败:', error);
    res.status(500).json({ success: false, error: '获取品牌列表失败' });
  }
});

export default router;
