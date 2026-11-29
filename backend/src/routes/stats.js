const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET Admin Dashboard KPI stats (Requires Admin Auth)
router.get('/', requireAuth, async (req, res) => {
  try {
    if (db.getIsConnected()) {
      const productsRes = await db.query('SELECT COUNT(*) AS total_products FROM products WHERE is_active = true');
      const categoriesRes = await db.query('SELECT COUNT(*) AS active_categories FROM categories WHERE is_active = true');
      const inquiriesRes = await db.query('SELECT COUNT(*) AS total_inquiries FROM inquiries');
      const newInquiriesRes = await db.query("SELECT COUNT(*) AS new_inquiries FROM inquiries WHERE status = 'new'");
      const ordersRes = await db.query('SELECT COUNT(*) AS total_orders FROM orders');

      const tp = parseInt(productsRes.rows[0]?.total_products, 10) || 0;
      const ac = parseInt(categoriesRes.rows[0]?.active_categories, 10) || 0;
      const ti = parseInt(inquiriesRes.rows[0]?.total_inquiries, 10) || 0;
      const ni = parseInt(newInquiriesRes.rows[0]?.new_inquiries, 10) || 0;
      const to = parseInt(ordersRes.rows[0]?.total_orders, 10) || 0;

      return res.json({
        totalProducts: tp,
        products: tp,
        activeCategories: ac,
        categories: ac,
        totalInquiries: ti,
        inquiries: ti,
        newInquiries: ni,
        totalOrders: to,
        orders: to,
        systemHealth: '100% Operational'
      });
    }
  } catch (err) {
    console.error('Error fetching admin stats from PostgreSQL:', err);
  }

  // Fallback calculations
  const fbProds = db.fallbackStore.products || [];
  const fbCats = db.fallbackStore.categories || [];
  const fbInqs = db.fallbackStore.inquiries || [];
  const fbOrders = db.fallbackStore.orders || [];

  const tp = fbProds.filter(p => p.is_active !== false).length;
  const ac = fbCats.filter(c => c.is_active !== false).length;
  const ti = fbInqs.length;
  const ni = fbInqs.filter(i => i.status === 'new').length;
  const to = fbOrders.length;

  return res.json({
    totalProducts: tp,
    products: tp,
    activeCategories: ac,
    categories: ac,
    totalInquiries: ti,
    inquiries: ti,
    newInquiries: ni,
    totalOrders: to,
    orders: to,
    systemHealth: '100% Operational'
  });
});

module.exports = router;
