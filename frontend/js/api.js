/* ============================================================================
   Digital Bank Passbook - Shared API Client & UI Helpers
   ============================================================================ */

const API_BASE =
  window.location.protocol === 'file:' ? 'http://localhost:5000/api' : '/api';

const TOKEN_KEY = 'dbp_token';
const USER_KEY = 'dbp_user';
const ACCOUNT_KEY = 'dbp_account';

const App = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  setSession({ token, user, account }) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },

  getAccount() {
    try {
      return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
    } catch {
      return null;
    }
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACCOUNT_KEY);
  },

  logout() {
    this.clearSession();
    window.location.href = 'login.html';
  },

  requireAuth() {
    if (!this.getToken()) {
      window.location.href = 'login.html';
      return false;
    }
    return true;
  },

  redirectIfLoggedIn() {
    if (this.getToken()) {
      window.location.href = 'dashboard.html';
      return true;
    }
    return false;
  },

  /**
   * Perform an authenticated or public JSON API call.
   */
  async request(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = this.getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const fetchOptions = {
      method: options.method || 'GET',
      headers,
    };

    if (options.body) {
      fetchOptions.body = isFormData ? options.body : JSON.stringify(options.body);
    }

    const response = await fetch(`${API_BASE}${endpoint}`, fetchOptions);

    // Handle expired/invalid token on protected pages
    if (response.status === 401 && !options.skipAuthRedirect) {
      this.clearSession();
      window.location.href = 'login.html?expired=1';
      throw new Error('Your session has expired. Please log in again.');
    }

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : { success: response.ok, message: await response.text() };

    if (!response.ok || data.success === false) {
      const err = new Error(data.message || `Request failed (${response.status})`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  },

  /**
   * Download a binary file (PDF / CSV) using the Authorization header and trigger save.
   */
  async downloadFile(endpoint, fallbackFilename) {
    const token = this.getToken();
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (response.status === 401) {
      this.clearSession();
      window.location.href = 'login.html?expired=1';
      throw new Error('Session expired. Please log in again.');
    }

    if (!response.ok) {
      let msg = 'Failed to download statement.';
      try {
        const errJson = await response.json();
        if (errJson.message) msg = errJson.message;
      } catch {
        // Ignore parse error
      }
      throw new Error(msg);
    }

    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : fallbackFilename;

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return filename;
  },

  formatINR(amount) {
    const num = Number(amount || 0);
    return `₹${num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  },

  formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  },

  formatDateTime(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  },

  escapeHtml(value) {
    const str = String(value ?? '');
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  getInitials(name) {
    if (!name) return 'U';
    return String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  },

  showAlert(containerId, message, type = 'error') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.classList.remove('hidden');
  },

  hideAlert(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.classList.add('hidden');
    el.textContent = '';
  },

  toast(message, type = 'info') {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    wrap.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  },

  setButtonLoading(button, isLoading, loadingText = 'Processing...') {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner"></span> ${this.escapeHtml(loadingText)}`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  },
};

window.App = App;
