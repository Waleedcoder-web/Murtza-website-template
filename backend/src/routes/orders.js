const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET all orders (Requires Admin Auth)
router.get('/', requireAuth, async (req, res) => {
  try {
    if (db.getIsConnected()) {
      const result = await db.query('SELECT * FROM orders ORDER BY created_at DESC');
      return res.json(result.rows);
    }
  } catch (err) {
    console.error('Error fetching orders:', err);
  }
  if (!db.fallbackStore.orders) db.fallbackStore.orders = [];
  return res.json(db.fallbackStore.orders);
});

// GET single order by order_number (supports optional ?email= verification)
const handleTrackOrder = async (req, res) => {
  const num = req.params.order_number.trim().toUpperCase();
  const emailFilter = (req.query.email || '').trim().toLowerCase();

  try {
    if (db.getIsConnected()) {
      let queryStr = 'SELECT * FROM orders WHERE UPPER(order_number) = $1';
      const params = [num];
      if (emailFilter) {
        queryStr += ' AND LOWER(email) = $2';
        params.push(emailFilter);
      }
      queryStr += ' LIMIT 1';
      const result = await db.query(queryStr, params);
      if (result && result.rows && result.rows.length > 0) return res.json(result.rows[0]);
    }
  } catch (err) {
    console.error('Error fetching order:', err);
  }

  if (!db.fallbackStore.orders) db.fallbackStore.orders = [];
  const order = db.fallbackStore.orders.find(o => {
    const numMatch = (o.order_number || '').toUpperCase() === num || String(o.id) === num;
    if (!numMatch) return false;
    if (emailFilter) {
      const oEmail = (o.email || o.customer_email || '').toLowerCase();
      return oEmail === emailFilter;
    }
    return true;
  });

  if (order) return res.json(order);
  return res.status(404).json({ error: 'Order not found with provided reference number.' });
};

router.get('/track/:order_number', handleTrackOrder);
router.get('/:order_number', handleTrackOrder);

// CREATE new order
router.post('/', async (req, res) => {
  const customer_name = req.body.customer_name || req.body.name || 'Valued Coach';
  const email = req.body.email || req.body.customer_email || '';
  const phone = req.body.phone || req.body.customer_phone || '';
  const { team_name, sport, delivery_date, items_count, total, notes, status, tracking_carrier, tracking_number } = req.body;
  const order_number = req.body.order_number || ('PO-' + Math.floor(100000 + Math.random() * 900000));
  const initialStatus = status || 'Order Received';
  const carrier = tracking_carrier || 'FedEx Priority Freight';
  const trackNum = tracking_number || '';
  const initialTrackingText = 'Order received at Snowtop Sports factory and queued for production.';

  try {
    if (db.getIsConnected()) {
      const result = await db.query(
        `INSERT INTO orders 
        (order_number, customer_name, email, phone, team_name, sport, delivery_date, items_count, total, status, tracking_carrier, tracking_number, tracking_status_text, notes) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
        [order_number, customer_name || 'Valued Coach', email, phone || '', team_name || '', sport || 'General Sportswear', delivery_date || null, items_count || 1, total || 0, initialStatus, carrier, trackNum, initialTrackingText, notes || '']
      );
      return res.status(201).json(result.rows[0]);
    }
  } catch (err) {
    console.error('Error creating order in DB:', err);
  }

  if (!db.fallbackStore.orders) db.fallbackStore.orders = [];
  const newOrder = {
    id: Date.now(),
    order_number,
    customer_name: customer_name || 'Valued Coach',
    email,
    phone: phone || '',
    team_name: team_name || '',
    sport: sport || 'General Sportswear',
    delivery_date: delivery_date || null,
    items_count: items_count || 1,
    total: parseFloat(total) || 0,
    status: initialStatus,
    tracking_carrier: carrier,
    tracking_number: trackNum,
    tracking_status_text: initialTrackingText,
    notes: notes || '',
    created_at: new Date().toISOString()
  };
  db.fallbackStore.orders.unshift(newOrder);
  if (db.savePersistentStore) db.savePersistentStore();
  return res.status(201).json(newOrder);
});

// PATCH order status & tracking info (Requires Admin Auth)
router.patch('/:id/status', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { status, tracking_carrier, tracking_number, tracking_status_text } = req.body;

  try {
    if (db.getIsConnected()) {
      const result = await db.query(
        `UPDATE orders 
         SET status = COALESCE($1, status),
             tracking_carrier = COALESCE($2, tracking_carrier),
             tracking_number = COALESCE($3, tracking_number),
             tracking_status_text = COALESCE($4, tracking_status_text),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 
         RETURNING *`,
        [status, tracking_carrier, tracking_number, tracking_status_text, id]
      );
      if (result.rows.length > 0) return res.json(result.rows[0]);
    }
  } catch (err) {
    console.error('Error updating status:', err);
  }

  const order = db.fallbackStore.orders.find(o => o.id === id);
  if (order) {
    if (status !== undefined) order.status = status;
    if (tracking_carrier !== undefined) order.tracking_carrier = tracking_carrier;
    if (tracking_number !== undefined) order.tracking_number = tracking_number;
    if (tracking_status_text !== undefined) order.tracking_status_text = tracking_status_text;
    order.updated_at = new Date().toISOString();
    if (db.savePersistentStore) db.savePersistentStore();
    return res.json(order);
  }
  return res.status(404).json({ error: 'Order not found' });
});

// DELETE order (Requires Admin Auth)
router.delete('/:id', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    if (db.getIsConnected()) {
      const result = await db.query('DELETE FROM orders WHERE id = $1 RETURNING *', [id]);
      if (result && result.rows.length > 0) {
        if (db.fallbackStore.orders) {
          db.fallbackStore.orders = db.fallbackStore.orders.filter(o => o.id !== id);
        }
        if (db.savePersistentStore) db.savePersistentStore();
        return res.json({ success: true, message: 'Order deleted successfully', deleted: result.rows[0] });
      }
    }
  } catch (err) {
    console.error('Error deleting order:', err);
    return res.status(500).json({ error: 'Failed to delete order: ' + err.message });
  }

  const idx = db.fallbackStore.orders.findIndex(o => o.id === id);
  if (idx !== -1) {
    const [removed] = db.fallbackStore.orders.splice(idx, 1);
    if (db.savePersistentStore) db.savePersistentStore();
    return res.json({ success: true, message: 'Order removed from local store', deleted: removed });
  }

  return res.status(404).json({ error: 'Order not found' });
});

module.exports = router;
