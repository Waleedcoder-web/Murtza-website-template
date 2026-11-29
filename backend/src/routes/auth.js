const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'snowtop_sports_secure_admin_jwt_secret_2026';

// Password verification helper (PBKDF2 with timing-safe comparison)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(inputPassword, storedHash) {
  if (!storedHash || !inputPassword) return false;
  try {
    if (storedHash.includes(':')) {
      const [salt, originalHash] = storedHash.split(':');
      const verifyHash = crypto.pbkdf2Sync(inputPassword, salt, 1000, 64, 'sha512').toString('hex');
      const bufA = Buffer.from(originalHash, 'hex');
      const bufB = Buffer.from(verifyHash, 'hex');
      if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
        return true;
      }
    }
  } catch (e) {
    return false;
  }
  return false;
}

// Generate simple HMAC signed token
function createToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60); // 7 days
  const data = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${data}`).digest('base64url');
  return `${header}.${data}.${signature}`;
}

// Verify token
function verifyToken(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, data, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${data}`).digest('base64url');
  if (signature !== expectedSig) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    return payload;
  } catch (e) {
    return null;
  }
}

/**
 * POST /api/auth/login
 * Validates admin credentials securely via PBKDF2 hash verification
 */
router.post('/login', async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const loginIdentifier = (email || username || '').trim().toLowerCase();
    const loginPassword = (password || '').trim();

    if (!loginIdentifier || !loginPassword) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    // Check Database or Fallback Store for matching user
    let adminUser = null;

    try {
      const queryRes = await db.query(
        'SELECT id, username, email, password_hash, role, is_active FROM admin_users WHERE (LOWER(email) = $1 OR LOWER(username) = $1) AND is_active = true LIMIT 1',
        [loginIdentifier]
      );

      if (queryRes && queryRes.rows && queryRes.rows.length > 0) {
        const user = queryRes.rows[0];
        if (verifyPassword(loginPassword, user.password_hash)) {
          adminUser = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role,
            is_active: user.is_active
          };
        }
      }
    } catch (dbErr) {
      console.warn('DB user query error, checking fallback store:', dbErr.message);
    }

    // Fallback store verification
    if (!adminUser && db.fallbackStore && Array.isArray(db.fallbackStore.admin_users)) {
      const fbUser = db.fallbackStore.admin_users.find(u => 
        (u.email.toLowerCase() === loginIdentifier || u.username.toLowerCase() === loginIdentifier) && u.is_active
      );
      if (fbUser && verifyPassword(loginPassword, fbUser.password_hash)) {
        adminUser = {
          id: fbUser.id,
          username: fbUser.username,
          email: fbUser.email,
          role: fbUser.role,
          is_active: fbUser.is_active
        };
      }
    }

    if (!adminUser) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials. Please enter valid admin email and password.'
      });
    }

    // Generate session token
    const token = createToken({
      id: adminUser.id,
      username: adminUser.username,
      email: adminUser.email,
      role: adminUser.role
    });

    return res.json({
      success: true,
      message: 'Login successful. Welcome back, Admin!',
      token,
      admin: adminUser
    });

  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: 'Server authentication error. Please try again.' });
  }
});

/**
 * GET /api/auth/verify (and alias /me)
 * Validates token
 */
router.get(['/verify', '/me'], (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : (req.query.token || '');

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ valid: false, error: 'Session expired or invalid token.' });
  }

  const adminData = {
    id: payload.id,
    username: payload.username,
    email: payload.email,
    role: payload.role
  };

  return res.json({
    valid: true,
    admin: adminData,
    user: adminData
  });
});

/**
 * POST /api/auth/change-password
 * Safely updates admin password
 */
router.post('/change-password', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const payload = verifyToken(token);

    const { email, current_password, new_password } = req.body;
    const userEmail = (payload?.email || email || '').trim().toLowerCase();
    const currPass = (current_password || '').trim();
    const newPass = (new_password || '').trim();

    if (!userEmail || !currPass || !newPass) {
      return res.status(400).json({ success: false, error: 'Email, current password, and new password are required.' });
    }

    if (newPass.length < 8) {
      return res.status(400).json({ success: false, error: 'New password must be at least 8 characters long.' });
    }

    let userFound = false;

    // Check Database
    try {
      const q = await db.query('SELECT * FROM admin_users WHERE LOWER(email) = $1 LIMIT 1', [userEmail]);
      if (q && q.rows && q.rows.length > 0) {
        const u = q.rows[0];
        if (verifyPassword(currPass, u.password_hash)) {
          const newHash = hashPassword(newPass);
          await db.query('UPDATE admin_users SET password_hash = $1 WHERE id = $2', [newHash, u.id]);
          userFound = true;
        } else {
          return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }
      }
    } catch (e) {
      console.warn('DB change-password notice:', e.message);
    }

    // Check Fallback store
    if (db.fallbackStore && Array.isArray(db.fallbackStore.admin_users)) {
      const fbUser = db.fallbackStore.admin_users.find(u => u.email.toLowerCase() === userEmail);
      if (fbUser) {
        if (verifyPassword(currPass, fbUser.password_hash)) {
          fbUser.password_hash = hashPassword(newPass);
          if (db.savePersistentStore) db.savePersistentStore();
          userFound = true;
        } else if (!userFound) {
          return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
        }
      }
    }

    if (!userFound) {
      return res.status(404).json({ success: false, error: 'Admin account not found.' });
    }

    return res.json({ success: true, message: 'Password updated successfully. Please use your new password next time.' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update password.' });
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', (req, res) => {
  return res.json({ success: true, message: 'Logged out successfully.' });
});

module.exports = router;
