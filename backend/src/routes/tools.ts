import { Router } from 'express';
import { matchProductsAsync, extractRequirements } from '../services/productMatcher';

const router = Router();

/**
 * 产品搜索工具 API
 * POST /api/tools/product-search
 * 
 * 供 OpenClaw SubAgent 调用，查询本地产品库
 */
router.post('/product-search', async (req, res) => {
  try {
    const { 
      query,           // 用户原始查询
      productType,     // 产品类型（可选）
      maxPrice,        // 最高价格（可选）
      brand,           // 品牌（可选）
      limit = 5        // 返回数量限制
    } = req.body;

    console.log('[Tool] 产品搜索:', query);

    // 从查询中提取需求
    const requirements = extractRequirements(query || '');
    
    // 合并显式参数
    if (productType) requirements.productType = productType;
    if (brand) requirements.brands = [brand];
    if (maxPrice) {
      // 如果有数量，计算单价预算
      const count = requirements.cameraCount || 1;
      requirements.budget = maxPrice * count;
    }

    // 执行匹配
    const { matched, recommendation } = await matchProductsAsync(requirements);

    // 限制返回数量
    const limited = matched.slice(0, limit);

    res.json({
      success: true,
      data: {
        products: limited.map((p: any) => ({
          id: p.id,
          vendor: p.vendor_name,
          model: p.name,
          type: p.type,
          price: p.price,
          specs: p.specs,
          warranty: p.warranty
        })),
        total: matched.length,
        summary: recommendation,
        requirements: {
          productType: requirements.productType,
          budget: requirements.budget,
          brands: requirements.brands
        }
      }
    });
  } catch (error: any) {
    console.error('[Tool] 产品搜索失败:', error);
    res.status(500).json({
      success: false,
      error: error.message || '产品搜索失败'
    });
  }
});

/**
 * 获取产品详情
 * GET /api/tools/product/:id
 */
router.get('/product/:id', async (req, res) => {
  try {
    const { getDb } = await import('../models/database');
    const db = getDb();
    const product = await db.get('SELECT * FROM products WHERE id = ?', req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: '产品不存在'
      });
    }

    res.json({
      success: true,
      data: {
        ...product,
        specs: product.specs ? JSON.parse(product.specs) : {}
      }
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
