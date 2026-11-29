const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

// Ensure upload directory exists (safely wrapped for serverless environments)
const uploadDir = path.join(__dirname, '../../../frontend/assets/images/uploads');
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch (e) {
  // Ignored in read-only serverless environments
}

const ALLOWED_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'svg',
  'pdf', 'xlsx', 'xls', 'csv', 'ai', 'psd'
]);

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

/**
 * POST /api/upload
 * Handles product images, customer logos, artwork mockups, and roster documents
 */
router.post('/', (req, res) => {
  try {
    const { data, filename } = req.body;
    if (!data) {
      return res.status(400).json({ error: 'No file data provided' });
    }

    // Parse base64 header (e.g. "data:image/png;base64,iVBORw...")
    const matches = data.match(/^data:([A-Za-z-+/0-9.]+);base64,(.+)$/);
    let base64Data = data;
    let extension = 'png';

    if (matches && matches.length === 3) {
      const mime = matches[1].toLowerCase();
      base64Data = matches[2];
      if (mime.includes('jpeg') || mime.includes('jpg')) extension = 'jpg';
      else if (mime.includes('png')) extension = 'png';
      else if (mime.includes('webp')) extension = 'webp';
      else if (mime.includes('svg')) extension = 'svg';
      else if (mime.includes('pdf')) extension = 'pdf';
      else if (mime.includes('sheet') || mime.includes('excel')) extension = 'xlsx';
      else if (mime.includes('csv')) extension = 'csv';
    } else if (filename) {
      const ext = path.extname(filename).toLowerCase().replace('.', '');
      if (ext) extension = ext;
    }

    if (filename && path.extname(filename)) {
      const ext = path.extname(filename).toLowerCase().replace('.', '');
      if (ALLOWED_EXTENSIONS.has(ext)) {
        extension = ext;
      }
    }

    // Whitelist extension check
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return res.status(400).json({
        error: `File type '.${extension}' is not permitted. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`
      });
    }

    const buffer = Buffer.from(base64Data, 'base64');

    // Size limit check
    if (buffer.length > MAX_FILE_SIZE) {
      return res.status(400).json({
        error: `File size exceeds the 20MB limit. Current size: ${(buffer.length / (1024 * 1024)).toFixed(2)} MB.`
      });
    }

    // SVG Script Sanitization
    if (extension === 'svg') {
      const svgText = buffer.toString('utf8');
      if (/<script[\s\S]*?>[\s\S]*?<\/script>/i.test(svgText) || /javascript:/i.test(svgText)) {
        return res.status(400).json({ error: 'SVG files containing embedded scripts are not allowed for security reasons.' });
      }
    }

    // Clean original filename
    const rawName = filename 
      ? path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9-_]/g, '_')
      : 'file';

    const safeFilename = `${rawName}-${Date.now()}.${extension}`;
    const destinationPath = path.join(uploadDir, safeFilename);

    // Write binary buffer if filesystem is writable
    try {
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      fs.writeFileSync(destinationPath, buffer);
      const publicUrl = `/assets/images/uploads/${safeFilename}`;
      console.log(`📸 File successfully stored: ${publicUrl}`);

      return res.status(201).json({
        success: true,
        url: publicUrl,
        filename: safeFilename,
        size: buffer.length
      });
    } catch (writeErr) {
      console.warn('ℹ️ Serverless read-only mode active: returning data URI directly.');
      return res.status(201).json({
        success: true,
        url: data,
        filename: safeFilename,
        size: buffer.length
      });
    }
  } catch (err) {
    console.error('Error handling file upload:', err);
    return res.status(500).json({ error: 'File upload failed: ' + err.message });
  }
});

module.exports = router;
