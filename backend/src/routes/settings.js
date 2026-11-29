const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET Site Settings (Public & Admin)
router.get('/', async (req, res) => {
  try {
    if (db.getIsConnected()) {
      const result = await db.query('SELECT * FROM site_settings WHERE id = 1 LIMIT 1');
      if (result && result.rows && result.rows.length > 0) {
        return res.json(result.rows[0]);
      }
    }
  } catch (err) {
    console.error('Error fetching site settings from DB:', err.message);
  }

  // Fallback memory store
  return res.json(db.fallbackStore.site_settings || {});
});

// PUT Site Settings (Requires Admin Auth)
router.put('/', requireAuth, async (req, res) => {
  const {
    site_name, phone, whatsapp, email, address, worldwide_shipping,
    working_hours_weekday, working_hours_weekend, support_hours,
    dispatch_info, about_text, turnaround_badge, factory_badge,
    proofs_badge, copyright_text
  } = req.body;

  // Validation
  if (email !== undefined) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email.trim())) {
      return res.status(400).json({ success: false, error: 'A valid official contact email address is required.' });
    }
  }

  if (phone !== undefined) {
    const cleanDigits = phone.replace(/[^\d]/g, '');
    if (!phone || cleanDigits.length < 7 || cleanDigits.length > 18) {
      return res.status(400).json({ success: false, error: 'Customer support phone must contain between 7 and 18 digits.' });
    }
  }

  if (whatsapp !== undefined) {
    const cleanDigits = whatsapp.replace(/[^\d]/g, '');
    if (!whatsapp || cleanDigits.length < 7 || cleanDigits.length > 18) {
      return res.status(400).json({ success: false, error: 'WhatsApp number must contain between 7 and 18 digits with country code.' });
    }
  }

  if (site_name !== undefined && (!site_name || site_name.trim().length < 2)) {
    return res.status(400).json({ success: false, error: 'Store / Brand name must be at least 2 characters long.' });
  }

  if (address !== undefined && (!address || address.trim().length < 5)) {
    return res.status(400).json({ success: false, error: 'Physical factory address must be at least 5 characters long.' });
  }

  if (about_text !== undefined && (!about_text || about_text.trim().length < 10)) {
    return res.status(400).json({ success: false, error: 'About Us description must be at least 10 characters long.' });
  }

  try {
    if (db.getIsConnected()) {
      const result = await db.query(
        `UPDATE site_settings
         SET site_name = COALESCE($1, site_name),
             phone = COALESCE($2, phone),
             whatsapp = COALESCE($3, whatsapp),
             email = COALESCE($4, email),
             address = COALESCE($5, address),
             worldwide_shipping = COALESCE($6, worldwide_shipping),
             working_hours_weekday = COALESCE($7, working_hours_weekday),
             working_hours_weekend = COALESCE($8, working_hours_weekend),
             support_hours = COALESCE($9, support_hours),
             dispatch_info = COALESCE($10, dispatch_info),
             about_text = COALESCE($11, about_text),
             turnaround_badge = COALESCE($12, turnaround_badge),
             factory_badge = COALESCE($13, factory_badge),
             proofs_badge = COALESCE($14, proofs_badge),
             copyright_text = COALESCE($15, copyright_text),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = 1
         RETURNING *`,
        [
          site_name, phone, whatsapp, email, address, worldwide_shipping,
          working_hours_weekday, working_hours_weekend, support_hours,
          dispatch_info, about_text, turnaround_badge, factory_badge,
          proofs_badge, copyright_text
        ]
      );

      if (result && result.rows && result.rows.length > 0) {
        return res.json({ success: true, settings: result.rows[0] });
      }
    }
  } catch (err) {
    console.error('Error updating site settings in DB:', err.message);
  }

  // Fallback memory update
  db.fallbackStore.site_settings = db.fallbackStore.site_settings || {};
  const s = db.fallbackStore.site_settings;
  if (site_name !== undefined) s.site_name = site_name;
  if (phone !== undefined) s.phone = phone;
  if (whatsapp !== undefined) s.whatsapp = whatsapp;
  if (email !== undefined) s.email = email;
  if (address !== undefined) s.address = address;
  if (worldwide_shipping !== undefined) s.worldwide_shipping = worldwide_shipping;
  if (working_hours_weekday !== undefined) s.working_hours_weekday = working_hours_weekday;
  if (working_hours_weekend !== undefined) s.working_hours_weekend = working_hours_weekend;
  if (support_hours !== undefined) s.support_hours = support_hours;
  if (dispatch_info !== undefined) s.dispatch_info = dispatch_info;
  if (about_text !== undefined) s.about_text = about_text;
  if (turnaround_badge !== undefined) s.turnaround_badge = turnaround_badge;
  if (factory_badge !== undefined) s.factory_badge = factory_badge;
  if (proofs_badge !== undefined) s.proofs_badge = proofs_badge;
  if (copyright_text !== undefined) s.copyright_text = copyright_text;

  if (db.savePersistentStore) db.savePersistentStore();
  return res.json({ success: true, settings: s });
});

module.exports = router;
