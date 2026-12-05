// portfolio-api.js
// Client API layer for Cloudflare Pages backend (D1, R2, Auth, Gemini)

(function(window) {
  'use strict';

  // Base API endpoint URL (default is same-origin '/api')
  const API_BASE = window.PORTFOLIO_API_URL || '/api';

  // Helper to detect if running in an environment without Cloudflare Pages Functions
  // (e.g. GitHub Pages at github.io, where /api/* will 404 or return HTML)
  const isGitHubPages = Boolean(
    window.location.hostname.endsWith('github.io') && !window.PORTFOLIO_API_URL
  );

  async function apiRequest(endpoint, options = {}) {
    if (isGitHubPages) {
      const fallbackErr = new Error('Cloudflare API unavailable on GitHub Pages origin without PORTFOLIO_API_URL');
      fallbackErr.status = 404;
      fallbackErr.isOriginMismatch = true;
      throw fallbackErr;
    }

    const url = `${API_BASE}${endpoint}`;
    const defaultHeaders = {};

    if (!(options.body instanceof FormData)) {
      defaultHeaders['Content-Type'] = 'application/json';
    }

    const response = await fetch(url, {
      ...options,
      credentials: 'include', // Includes HTTP-only session cookies
      headers: {
        ...defaultHeaders,
        ...(options.headers || {})
      }
    });

    let data;
    const contentType = response.headers.get('Content-Type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const message = (data && data.error) || (typeof data === 'string' ? data : `Request failed (${response.status})`);
      const error = new Error(message);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }

  const PortfolioApi = {
    // Auth operations
    auth: {
      async getMe() {
        try {
          return await apiRequest('/auth/me');
        } catch (err) {
          return { authenticated: false, user: null, isAllowedAuthor: false };
        }
      },

      signIn(redirectTo) {
        if (isGitHubPages && window.supabase && window.SUPABASE_CONFIG) {
          const client = window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.anonKey);
          return client.auth.signInWithOAuth({
            provider: 'github',
            options: { redirectTo: window.location.href }
          });
        }
        const target = redirectTo || window.location.pathname + window.location.search;
        window.location.href = `${API_BASE}/auth/github?redirect_to=${encodeURIComponent(target)}`;
      },

      async signOut() {
        return await apiRequest('/auth/logout', { method: 'POST' });
      }
    },

    // Resume Profile
    resume: {
      async get() {
        return await apiRequest('/resume');
      },

      async updateSummary(summary) {
        return await apiRequest('/resume', {
          method: 'PUT',
          body: JSON.stringify({ summary })
        });
      }
    },

    // Work Experience
    experience: {
      async list() {
        return await apiRequest('/experience');
      },

      async create(data) {
        return await apiRequest('/experience', {
          method: 'POST',
          body: JSON.stringify(data)
        });
      },

      async update(id, data) {
        return await apiRequest(`/experience/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(data)
        });
      },

      async delete(id) {
        return await apiRequest(`/experience/${encodeURIComponent(id)}`, {
          method: 'DELETE'
        });
      }
    },

    // Project Updates
    projects: {
      async list(repoFullName) {
        const query = repoFullName ? `?repo=${encodeURIComponent(repoFullName)}` : '';
        return await apiRequest(`/projects${query}`);
      },

      async create(data) {
        return await apiRequest('/projects', {
          method: 'POST',
          body: JSON.stringify(data)
        });
      },

      async update(id, data) {
        return await apiRequest(`/projects/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(data)
        });
      },

      async delete(id) {
        return await apiRequest(`/projects/${encodeURIComponent(id)}`, {
          method: 'DELETE'
        });
      }
    },

    // Media (R2)
    media: {
      async upload(file) {
        const formData = new FormData();
        formData.append('file', file);
        return await apiRequest('/media/upload', {
          method: 'POST',
          body: formData
        });
      },

      async delete(key) {
        return await apiRequest(`/media/${encodeURIComponent(key)}`, {
          method: 'DELETE'
        });
      }
    },

    // Gemini AI proxy
    gemini: {
      async generateContent({ model, system, prompt, outputTokens }) {
        return await apiRequest('/gemini', {
          method: 'POST',
          body: JSON.stringify({ model, system, prompt, outputTokens })
        });
      }
    }
  };

  window.PortfolioApi = PortfolioApi;
})(window);
