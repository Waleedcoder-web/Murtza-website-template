const http = require('http');
const fs = require('fs');
const path = require('path');

// Set PORT before requiring app
process.env.PORT = '5055';
process.env.NODE_ENV = 'test';

const app = require('./backend/src/app');
const server = http.createServer(app);

const PORT = 5055;
const BASE_URL = `http://localhost:${PORT}`;

function request(method, route, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(route, BASE_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: { ...headers }
    };

    let postData = null;
    if (body && typeof body === 'object') {
      postData = JSON.stringify(body);
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    } else if (typeof body === 'string') {
      postData = body;
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch(e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: json !== null ? json : data
        });
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Starting Automated Verification Suite...\n');
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  await new Promise(r => server.listen(PORT, r));
  console.log(`Server listening on port ${PORT}\n`);

  try {
    // 1. Health check & Helmet Security Headers
    console.log('--- 1. Security Headers & Health ---');
    const health = await request('GET', '/api/health');
    assert(health.status === 200 && health.data.status === 'ok', 'GET /api/health returns 200 OK');
    assert(health.headers['x-content-type-options'] === 'nosniff', 'Helmet nosniff header present');
    assert(health.headers['x-frame-options'] === 'SAMEORIGIN', 'Helmet X-Frame-Options header present');

    // 2. Unauthenticated Mutation Rejections (requireAuth Middleware)
    console.log('\n--- 2. Route Protection & Auth Rejection ---');
    const unauthProduct = await request('POST', '/api/products', { name: 'Hack Item' });
    assert(unauthProduct.status === 401, 'POST /api/products without token returns 401 Unauthorized');

    const unauthCategory = await request('POST', '/api/categories', { name: 'Hack Category' });
    assert(unauthCategory.status === 401, 'POST /api/categories without token returns 401 Unauthorized');

    const unauthOrders = await request('GET', '/api/orders');
    assert(unauthOrders.status === 401, 'GET /api/orders without token returns 401 Unauthorized');

    const unauthStats = await request('GET', '/api/stats');
    assert(unauthStats.status === 401, 'GET /api/stats without token returns 401 Unauthorized');

    const unauthSettings = await request('PUT', '/api/settings', { company_name: 'Hacked' });
    assert(unauthSettings.status === 401, 'PUT /api/settings without token returns 401 Unauthorized');

    // 3. Admin Authentication & JWT Generation
    console.log('\n--- 3. Admin Login & JWT Issuance ---');
    const badLogin = await request('POST', '/api/auth/login', { email: 'murtza@gmail.com', password: 'wrongpassword' });
    assert(badLogin.status === 401, 'Bad credentials return 401');

    const goodLogin = await request('POST', '/api/auth/login', { email: 'murtza@gmail.com', password: 'murtza123@' });
    assert(goodLogin.status === 200 && goodLogin.data.token, 'Valid login returns 200 and JWT token');
    const token = goodLogin.data.token;
    const authHeaders = { 'Authorization': `Bearer ${token}` };

    // 4. Authenticated Operations (Admin CRUD)
    console.log('\n--- 4. Authenticated Admin Actions ---');
    const stats = await request('GET', '/api/stats', null, authHeaders);
    assert(stats.status === 200 && typeof stats.data.totalProducts === 'number', 'GET /api/stats with Bearer token succeeds');

    // Add a new Category
    const newCat = await request('POST', '/api/categories', {
      name: 'Automated Test Uniforms',
      slug: 'automated-test-uniforms',
      description: 'Created by automated test suite'
    }, authHeaders);
    assert(newCat.status === 201 && newCat.data.name === 'Automated Test Uniforms', 'POST /api/categories succeeds');
    const catId = newCat.data.id;

    // Add a new Product
    const newProd = await request('POST', '/api/products', {
      name: 'Pro Soccer Jersey Test',
      category: 'automated-test-uniforms',
      category_id: catId,
      base_price: 39.99,
      description: 'High performance breathable jersey'
    }, authHeaders);
    assert(newProd.status === 201 && newProd.data.name === 'Pro Soccer Jersey Test', 'POST /api/products succeeds');
    const prodId = newProd.data.id;

    // 5. Public Storefront Access & Order Flow
    console.log('\n--- 5. Public Storefront & Orders ---');
    const publicProducts = await request('GET', '/api/products');
    assert(publicProducts.status === 200 && Array.isArray(publicProducts.data), 'Public GET /api/products returns array');
    const foundProd = publicProducts.data.find(p => p.id === prodId);
    assert(foundProd && foundProd.name === 'Pro Soccer Jersey Test', 'Created product is immediately visible on storefront');

    // Place an Order
    const placeOrderRes = await request('POST', '/api/orders', {
      customer_name: 'Test Customer',
      customer_email: 'test@example.com',
      customer_phone: '1234567890',
      product_name: 'Pro Soccer Jersey Test',
      quantity: 15,
      total_amount: 599.85,
      status: 'pending',
      notes: 'Test order note'
    });
    assert(placeOrderRes.status === 201 && placeOrderRes.data.order_number, 'Public POST /api/orders places order successfully');
    const orderNumber = placeOrderRes.data.order_number;
    const orderId = placeOrderRes.data.id;

    // Order Tracking (Public)
    const trackingRes = await request('GET', `/api/orders/track/${orderNumber}`);
    assert(trackingRes.status === 200 && trackingRes.data.order_number === orderNumber, 'Order tracking by order_number returns order');

    // Admin Order Management
    const adminOrders = await request('GET', '/api/orders', null, authHeaders);
    assert(adminOrders.status === 200 && adminOrders.data.some(o => o.order_number === orderNumber), 'Admin can view placed order');

    const updateStatus = await request('PATCH', `/api/orders/${orderId}/status`, { status: 'in_production' }, authHeaders);
    assert(updateStatus.status === 200 && updateStatus.data.status === 'in_production', 'Admin updates order status to in_production');

    // 6. Contact Inquiries & Admin Replies
    console.log('\n--- 6. Contact Inquiries ---');
    const contactPost = await request('POST', '/api/contact', {
      name: 'John Doe',
      email: 'john@example.com',
      subject: 'Custom Uniform Quote',
      message: 'Need 50 custom basketball kits'
    });
    assert(contactPost.status === 201, 'Public POST /api/contact submits inquiry');
    const inquiryId = contactPost.data.id;

    const contactList = await request('GET', '/api/contact', null, authHeaders);
    assert(contactList.status === 200 && contactList.data.some(c => c.id === inquiryId), 'Admin lists inquiry');

    const contactReply = await request('PATCH', `/api/contact/${inquiryId}/reply`, { reply_notes: 'Quote sent by email' }, authHeaders);
    assert(contactReply.status === 200 && contactReply.data.reply_notes === 'Quote sent by email', 'Admin replies to inquiry');

    // 6b. Site Settings Validation & Updates
    console.log('\n--- 6b. Settings Form Validation ---');
    const badEmailSettings = await request('PUT', '/api/settings', { email: 'not-an-email' }, authHeaders);
    assert(badEmailSettings.status === 400, 'PUT /api/settings with invalid email rejected with 400');

    const badPhoneSettings = await request('PUT', '/api/settings', { phone: '123' }, authHeaders);
    assert(badPhoneSettings.status === 400, 'PUT /api/settings with short phone rejected with 400');

    const validSettings = await request('PUT', '/api/settings', {
      site_name: 'Snowtop Sports Elite',
      email: 'snowtopsports@gmail.com',
      phone: '+92 304 0999605',
      address: 'Defence Road, Near GEPCO Office, Sialkot, Pakistan'
    }, authHeaders);
    assert(validSettings.status === 200 && validSettings.data.settings.site_name === 'Snowtop Sports Elite', 'PUT /api/settings saves valid settings');

    // Restore default site name
    await request('PUT', '/api/settings', { site_name: 'Snowtop Sports' }, authHeaders);

    // 7. Disk Persistence Check
    console.log('\n--- 7. Zero-Loss Disk Persistence ---');
    const persistentStorePath = path.join(__dirname, 'backend', 'src', 'db', 'persistent_store.json');
    assert(fs.existsSync(persistentStorePath), 'persistent_store.json file exists on disk');
    const storeContent = JSON.parse(fs.readFileSync(persistentStorePath, 'utf8'));
    assert(storeContent.products && storeContent.products.some(p => p.id === prodId), 'Persistent store contains newly created product');
    assert(storeContent.orders && storeContent.orders.some(o => o.id === orderId), 'Persistent store contains newly created order');
    assert(storeContent.categories && storeContent.categories.some(c => c.id === catId), 'Persistent store contains newly created category');

    // 8. File Upload & Validation
    console.log('\n--- 8. File Upload Protection ---');
    // Upload small image
    const validUpload = await request('POST', '/api/upload', {
      name: 'test-badge.png',
      data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    });
    assert((validUpload.status === 200 || validUpload.status === 201) && validUpload.data.url, 'Valid PNG upload returns file URL');

    // Upload malicious SVG with script tag (should be sanitized or rejected)
    const svgScript = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert("XSS")</script><rect width="100" height="100"/></svg>`;
    const svgBase64 = Buffer.from(svgScript).toString('base64');
    const maliciousUpload = await request('POST', '/api/upload', {
      name: 'evil.svg',
      data: `data:image/svg+xml;base64,${svgBase64}`
    });
    // Check that script tag was sanitized
    if (maliciousUpload.status === 200) {
      const uploadedFileContent = fs.readFileSync(path.join(__dirname, maliciousUpload.data.url), 'utf8');
      assert(!uploadedFileContent.includes('<script>'), 'Malicious SVG script tag stripped by backend sanitizer');
    } else {
      assert(maliciousUpload.status === 400, 'Malicious file rejected');
    }

    // 9. SEO & Static File Verification
    console.log('\n--- 9. SEO & Metadata Verification ---');
    const robotsPath = path.join(__dirname, 'frontend', 'robots.txt');
    const sitemapPath = path.join(__dirname, 'frontend', 'sitemap.xml');
    assert(fs.existsSync(robotsPath), 'frontend/robots.txt exists');
    assert(fs.existsSync(sitemapPath), 'frontend/sitemap.xml exists');

    console.log(`\n========================================`);
    console.log(`Results: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

  } catch (err) {
    console.error('Fatal test error:', err);
    failed++;
  } finally {
    server.close();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTests();
