/**
 * SNOWTOP SPORTS - ADMIN PANEL JAVASCRIPT (admin.js)
 * Live Integration with PostgreSQL API & Products/Inquiries Management
 */

function getApiBase() {
  if (window.location.protocol === 'file:') return 'http://localhost:5000/api';
  const host = window.location.hostname || '';
  const port = window.location.port || '';
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.');
  if (isLocal && port && port !== '5000') return `http://${host}:5000/api`;
  return '/api';
}

function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) return url;
  const clean = url.startsWith('/') ? url : '/' + url;
  if (window.location.protocol === 'file:') return 'http://localhost:5000' + clean;
  const host = window.location.hostname || '';
  const port = window.location.port || '';
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.');
  if (isLocal && port && port !== '5000') return `http://${host}:5000` + clean;
  return clean;
}

const AdminApp = {
  API_BASE: getApiBase(),
  resolveAssetUrl: resolveAssetUrl,

  getAuthToken() {
    return localStorage.getItem('snowtop_admin_token') || sessionStorage.getItem('snowtop_admin_token') || '';
  },

  getAuthHeaders(customHeaders = {}) {
    const token = this.getAuthToken();
    const headers = { 'Content-Type': 'application/json', ...customHeaders };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  },

  async checkHealth() {
    try {
      const res = await fetch(`${this.API_BASE}/health`);
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('Health check not reachable', e);
    }
    return null;
  },

  async fetchStats() {
    try {
      const res = await fetch(`${this.API_BASE}/stats`, {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.warn('Backend API not reachable', e);
    }
    return {
      totalProducts: 0,
      activeCategories: 0,
      totalInquiries: 0,
      totalOrders: 0,
      systemHealth: 'Offline'
    };
  },

  async fetchInquiries() {
    try {
      const res = await fetch(`${this.API_BASE}/contact`, {
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (e) {
      console.warn('API error fetching inquiries', e);
    }
    return [];
  },

  async fetchProducts() {
    try {
      const res = await fetch(`${this.API_BASE}/products`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          return data.map(p => ({
            ...p,
            image: resolveAssetUrl(p.image)
          }));
        }
      }
    } catch (e) {
      console.warn('API error fetching products', e);
    }
    return [];
  },

  async createProduct(productData) {
    try {
      // Ensure backend receives standard absolute or relative image path
      let payloadImage = productData.image || '';
      if (payloadImage.startsWith('../')) {
        payloadImage = payloadImage.replace(/^\.\./, '');
      }

      const res = await fetch(`${this.API_BASE}/products`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          name: productData.name,
          price: productData.price,
          sport: productData.sport,
          category: productData.category || 'New Arrivals',
          image: payloadImage,
          description: productData.description || ''
        })
      });

      if (res.ok) {
        const created = await res.json();
        this.showAdminToast(`Product "${created.name}" published to database & storefront!`, 'bi-check-circle-fill text-success');
        return created;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create product');
    } catch (e) {
      console.error('API error creating product:', e);
      this.showAdminToast('Error creating product: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      throw e;
    }
  },

  async updateProduct(id, productData) {
    try {
      let payloadImage = productData.image;
      if (productData.imageFile) {
        payloadImage = await this.uploadImage(productData.imageFile);
      }

      const res = await fetch(`${this.API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({
          name: productData.name,
          sku: productData.sku,
          price: productData.price,
          sport: productData.sport,
          category: productData.category,
          image: payloadImage,
          description: productData.description,
          is_active: productData.is_active
        })
      });

      if (res.ok) {
        const updated = await res.json();
        this.showAdminToast(`Product "${updated.name}" updated successfully!`, 'bi-check-circle-fill text-success');
        return updated;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update product');
    } catch (e) {
      console.error('API error updating product:', e);
      this.showAdminToast('Error updating product: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      throw e;
    }
  },

  async deleteProduct(id) {
    try {
      const res = await fetch(`${this.API_BASE}/products/${id}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders()
      });
      if (res.ok) {
        this.showAdminToast('Product deleted from database & catalog.', 'bi-trash-fill text-danger');
        return true;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to delete product');
    } catch (e) {
      console.error('API error deleting product:', e);
      this.showAdminToast('Error deleting product: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      return false;
    }
  },

  async fetchCategories() {
    try {
      const res = await fetch(`${this.API_BASE}/categories`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    } catch (e) {
      console.warn('API error fetching categories', e);
    }
    return [];
  },

  async createCategory(categoryData) {
    try {
      const res = await fetch(`${this.API_BASE}/categories`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(categoryData)
      });
      if (res.ok) {
        const created = await res.json();
        this.showAdminToast(`Category "${created.name}" created!`, 'bi-check-circle-fill text-success');
        return created;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to create category');
    } catch (e) {
      console.error('API error creating category:', e);
      this.showAdminToast('Error creating category: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      throw e;
    }
  },

  async updateCategory(id, categoryData) {
    try {
      const res = await fetch(`${this.API_BASE}/categories/${id}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(categoryData)
      });
      if (res.ok) {
        const updated = await res.json();
        this.showAdminToast(`Category "${updated.name}" updated!`, 'bi-check-circle-fill text-success');
        return updated;
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update category');
    } catch (e) {
      console.error('API error updating category:', e);
      this.showAdminToast('Error updating category: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      throw e;
    }
  },

  async deleteCategory(id) {
    const res = await fetch(`${this.API_BASE}/categories/${id}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders()
    });
    if (res.ok) {
      const data = await res.json();
      const count = data.deletedProductsCount || 0;
      const msg = count > 0 
        ? `Category and ${count} associated product(s) deleted permanently.` 
        : 'Category deleted successfully.';
      this.showAdminToast(msg, 'bi-trash-fill text-danger');
      return data;
    }
    const errData = await res.json().catch(() => ({}));
    const errMsg = errData.error || 'Failed to delete category';
    this.showAdminToast(errMsg, 'bi-exclamation-triangle-fill text-warning');
    throw new Error(errMsg);
  },

  async uploadImage(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file provided'));

      const sendPayload = async (base64Data) => {
        try {
          const res = await fetch(`${this.API_BASE}/upload`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: file.name,
              data: base64Data
            })
          });

          if (res.ok) {
            const data = await res.json();
            resolve(data);
          } else {
            let errMsg = 'Upload failed';
            try {
              const cloned = res.clone();
              const err = await cloned.json();
              errMsg = err.error || err.message || errMsg;
            } catch {
              try {
                const text = await res.text();
                if (res.status === 413 || text.includes('Request Entity Too Large') || text.includes('PayloadTooLargeError')) {
                  errMsg = 'Image size exceeds Vercel 4.5MB serverless limit. Please choose a smaller image.';
                } else if (text) {
                  errMsg = text.slice(0, 150);
                }
              } catch {}
            }
            reject(new Error(errMsg));
          }
        } catch (err) {
          reject(err);
        }
      };

      // Client-side auto-optimization for images to keep uploads safely under 500KB
      if (file.type && file.type.startsWith('image/') && !file.type.includes('svg')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const rawData = e.target.result;
          const img = new Image();
          img.onload = () => {
            const maxDim = 1200;
            let width = img.width;
            let height = img.height;

            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            const isPng = file.type.includes('png');
            let dataUrl = '';
            if (isPng) {
              try {
                dataUrl = canvas.toDataURL('image/webp', 0.85);
              } catch {
                dataUrl = '';
              }
              if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
                dataUrl = canvas.toDataURL('image/png');
              }
            } else {
              dataUrl = canvas.toDataURL('image/jpeg', 0.82);
            }
            sendPayload(dataUrl);
          };
          img.onerror = () => sendPayload(rawData);
          img.src = rawData;
        };
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = () => sendPayload(reader.result);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
      }
    });
  },

  async replyToInquiry(id) {
    try {
      const res = await fetch(`${this.API_BASE}/contact/${id}/reply`, {
        method: 'PATCH',
        headers: this.getAuthHeaders(),
        body: JSON.stringify({ reply_notes: 'Response proposal sent.' })
      });
      if (res.ok) {
        this.showAdminToast('Proposal & response dispatched!', 'bi-check-circle-fill text-success');
        return true;
      }
      throw new Error('Failed to save reply');
    } catch (e) {
      this.showAdminToast('Error sending reply: ' + e.message, 'bi-exclamation-triangle-fill text-warning');
      return false;
    }
  },

  async fetchSettings() {
    try {
      const res = await fetch(`${this.API_BASE}/settings`);
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API error fetching settings', e);
    }
    return null;
  },

  async updateSettings(settingsData) {
    try {
      const res = await fetch(`${this.API_BASE}/settings`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(settingsData)
      });
      if (res.ok) {
        const data = await res.json();
        this.showAdminToast('Site settings updated in database!', 'bi-check-circle-fill text-success');
        return data.settings;
      }
    } catch (e) {
      console.error('API error updating settings:', e);
      this.showAdminToast('Failed to update settings', 'bi-exclamation-triangle-fill text-warning');
    }
    return null;
  },

  async fetchOrders() {
    try {
      const res = await fetch(`${this.API_BASE}/orders`, {
        headers: this.getAuthHeaders()
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('API error fetching orders', e);
    }
    return [];
  },

  showAdminToast(msg, iconClass = 'bi-bell-fill text-info') {
    let toast = document.getElementById('adminToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'adminToast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<i class="bi ${iconClass} fs-5"></i> <span>${msg}</span>`;
    toast.style.display = 'inline-flex';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      toast.style.display = 'none';
    }, 2800);
  }
};
