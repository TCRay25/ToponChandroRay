'use client';

// ============================================================
// Central API utility — Next.js Full-Stack (/api/*)
// DB: Supabase PostgreSQL (pg) | Auth: JWT + Google OAuth | Storage: Cloudinary
// ============================================================

const BASE_URL = '/api';
export const SOCKET_URL = '';

export const resolveMediaUrl = (url, fallback = '') => {
  if (!url) return fallback;
  const normalizedUrl = String(url).replace(/\\/g, '/');
  if (
    /^https?:\/\//i.test(normalizedUrl) ||
    normalizedUrl.startsWith('blob:') ||
    normalizedUrl.startsWith('data:') ||
    normalizedUrl.startsWith('/')
  ) {
    return normalizedUrl;
  }
  return `/${normalizedUrl}`;
};

const getToken = () => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('portfolio_token');
};

const getHeaders = (isProtected = false, isJson = true) => {
  const headers = {};
  if (isJson) headers['Content-Type'] = 'application/json';
  if (isProtected) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// ============================================================
// AUTH APIs (JWT + Google OAuth 2.0)
// ============================================================
export const authAPI = {
  login: async (email, password) => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.success && data.token && data.user) {
      authAPI.saveSession(data.token, data.user);
    }
    return data;
  },

  register: async (name, email, password) => {
    const res = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (data.success && data.token && data.user) {
      authAPI.saveSession(data.token, data.user);
    }
    return data;
  },

  loginWithGoogle: () => {
    window.location.href = `${BASE_URL}/auth/google`;
  },

  verifyEmail: async () => ({
    success: true,
    message: 'Email verified.',
  }),

  getMe: async () => {
    const res = await fetch(`${BASE_URL}/auth/me`, {
      headers: getHeaders(true),
    });
    return res.json();
  },

  logout: async () => {
    try {
      await fetch(`${BASE_URL}/auth/logout`, { method: 'POST', headers: getHeaders(true) });
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('portfolio_token');
      localStorage.removeItem('portfolio_user');
    }
  },

  saveSession: (token, user) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('portfolio_token', token);
    localStorage.setItem('portfolio_user', JSON.stringify(user));
  },

  loadSession: () => {
    if (typeof window === 'undefined') return null;
    const token = getToken();
    const userStr = localStorage.getItem('portfolio_user');
    if (!token || !userStr) return null;
    try {
      return { token, user: JSON.parse(userStr) };
    } catch {
      return null;
    }
  },
};

// ============================================================
// PROFILE & UPLOADS (Cloudinary)
// ============================================================
export const profileAPI = {
  getPublicProfile: async () => {
    const res = await fetch(`${BASE_URL}/profile`, { cache: 'no-store' });
    return res.json();
  },

  updateProfile: async (profileData) => {
    const res = await fetch(`${BASE_URL}/profile`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify(profileData),
    });
    return res.json();
  },

  setAsPortfolioProfile: async (id) => {
    const res = await fetch(`${BASE_URL}/users/${id}/set-portfolio`, {
      method: 'PUT',
      headers: getHeaders(true),
    });
    return res.json();
  },
};

export const uploadAPI = {
  uploadFile: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${BASE_URL}/profile/upload`, {
      method: 'POST',
      headers: getHeaders(true, false),
      body: formData,
    });
    return res.json();
  },
};

// ============================================================
// SUMMARY & USER MANAGEMENT APIs
// ============================================================
export const summaryAPI = {
  getSummary: async () => (await fetch(`${BASE_URL}/summary`, { headers: getHeaders(true) })).json(),
  getProjectPlanStats: async () =>
    (await fetch(`${BASE_URL}/summary/project-plan-stats`, { headers: getHeaders(true) })).json(),
};

export const userAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/users`, { headers: getHeaders(true) })).json(),
  updateRole: async (id, role) =>
    (await fetch(`${BASE_URL}/users/${id}/role`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify({ role }),
    })).json(),
  setAsPortfolioProfile: async (id) =>
    (await fetch(`${BASE_URL}/users/${id}/set-portfolio`, {
      method: 'PUT',
      headers: getHeaders(true),
    })).json(),
};

// ============================================================
// PROJECTS, SKILLS, CERTIFICATES, TESTIMONIALS, EDUCATION APIs
// ============================================================
export const projectsAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/projects`, { cache: 'no-store' })).json(),
  getFeatured: async () => (await fetch(`${BASE_URL}/projects/featured`, { cache: 'no-store' })).json(),
  create: async (formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/projects`, {
      method: 'POST',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  add: async (formData) => projectsAPI.create(formData),
  update: async (id, formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/projects/${id}`, {
      method: 'PUT',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  delete: async (id) =>
    (await fetch(`${BASE_URL}/projects/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const skillAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/skills`)).json(),
  create: async (skillData) =>
    (await fetch(`${BASE_URL}/skills`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(skillData) })).json(),
  update: async (id, skillData) =>
    (await fetch(`${BASE_URL}/skills/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(skillData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/skills/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const certificateAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/certificates`)).json(),
  create: async (formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/certificates`, {
      method: 'POST',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  update: async (id, formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/certificates/${id}`, {
      method: 'PUT',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  delete: async (id) =>
    (await fetch(`${BASE_URL}/certificates/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const testimonialAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/testimonials`)).json(),
  create: async (formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/testimonials`, {
      method: 'POST',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  update: async (id, formData) => {
    const isForm = formData instanceof FormData;
    const res = await fetch(`${BASE_URL}/testimonials/${id}`, {
      method: 'PUT',
      headers: getHeaders(true, !isForm),
      body: isForm ? formData : JSON.stringify(formData),
    });
    return res.json();
  },
  delete: async (id) =>
    (await fetch(`${BASE_URL}/testimonials/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const educationAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/education`)).json(),
  create: async (educationData) =>
    (await fetch(`${BASE_URL}/education`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(educationData) })).json(),
  update: async (id, educationData) =>
    (await fetch(`${BASE_URL}/education/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(educationData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/education/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

// ============================================================
// MESSAGES & LIVE CHAT APIs
// ============================================================
export const messagesAPI = {
  sendPublic: async (senderName, senderEmail, message) =>
    (await fetch(`${BASE_URL}/messages`, {
      method: 'POST',
      headers: getHeaders(false),
      body: JSON.stringify({ senderName, senderEmail, message }),
    })).json(),
  sendSecure: async (message) =>
    (await fetch(`${BASE_URL}/messages/secure`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ message }),
    })).json(),
  getSent: async () => (await fetch(`${BASE_URL}/messages/sent`, { headers: getHeaders(true) })).json(),
  markAsRead: async (id) =>
    (await fetch(`${BASE_URL}/messages/${id}/read`, { method: 'PATCH', headers: getHeaders(true) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/messages/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
  sendPaymentConfirmation: async (transactionId, message, amount, projectType) =>
    (await fetch(`${BASE_URL}/messages/payment-confirmation`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ transactionId, message, amount, projectType }),
    })).json(),
  getPaymentConfirmations: async () =>
    (await fetch(`${BASE_URL}/messages/payment-confirmations`, { headers: getHeaders(true) })).json(),
  userReply: async (id, replyMessage) =>
    (await fetch(`${BASE_URL}/messages/${id}/user-reply`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ message: replyMessage }),
    })).json(),
};

export const chatAPI = {
  getUserSession: async () =>
    (await fetch(`${BASE_URL}/chat`, { headers: getHeaders(true), cache: 'no-store' })).json(),
  getAdminSessions: async () =>
    (await fetch(`${BASE_URL}/chat?scope=admin`, { headers: getHeaders(true), cache: 'no-store' })).json(),
  sendMessage: async (message, targetUserId = null, attachment = null) =>
    (await fetch(`${BASE_URL}/chat`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({
        message,
        targetUserId,
        ...(attachment || {}),
      }),
    })).json(),
  uploadAttachment: async (file, attachmentType = null) => {
    const formData = new FormData();
    formData.append('file', file);
    if (attachmentType) formData.append('attachmentType', attachmentType);
    const res = await fetch(`${BASE_URL}/chat/upload`, {
      method: 'POST',
      headers: getHeaders(true, false),
      body: formData,
    });
    return res.json();
  },
  markRead: async (sessionId) =>
    (await fetch(`${BASE_URL}/chat`, {
      method: 'PATCH',
      headers: getHeaders(true),
      body: JSON.stringify({ sessionId }),
    })).json(),
};

export const callAPI = {
  pollIncoming: async () => (await fetch(`${BASE_URL}/call`, { headers: getHeaders(true) })).json(),
  getCall: async (callId) =>
    (await fetch(`${BASE_URL}/call?callId=${encodeURIComponent(callId)}`, { headers: getHeaders(true) })).json(),
  startCall: async ({ targetUserId = null, callType = 'audio', offer }) =>
    (await fetch(`${BASE_URL}/call`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ targetUserId, callType, offer }),
    })).json(),
  updateCall: async (payload) =>
    (await fetch(`${BASE_URL}/call`, {
      method: 'PATCH',
      headers: getHeaders(true),
      body: JSON.stringify(payload),
    })).json(),
};

// ============================================================
// CMS APIs (BLOG, PRODUCT, CATEGORY, FAQ, SOCIAL, BANNER)
// ============================================================
export const blogAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/blog-posts`)).json(),
  getOne: async (id) => (await fetch(`${BASE_URL}/blog-posts/${id}`)).json(),
  create: async (blogData) =>
    (await fetch(`${BASE_URL}/admin/blog-posts`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(blogData) })).json(),
  update: async (id, blogData) =>
    (await fetch(`${BASE_URL}/admin/blog-posts/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(blogData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/blog-posts/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const productAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/products`)).json(),
  getOne: async (id) => (await fetch(`${BASE_URL}/products/${id}`)).json(),
  create: async (productData) =>
    (await fetch(`${BASE_URL}/admin/products`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(productData) })).json(),
  update: async (id, productData) =>
    (await fetch(`${BASE_URL}/admin/products/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(productData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/products/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const categoryAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/categories`)).json(),
  getOne: async (id) => (await fetch(`${BASE_URL}/categories/${id}`)).json(),
  create: async (categoryData) =>
    (await fetch(`${BASE_URL}/admin/categories`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(categoryData) })).json(),
  update: async (id, categoryData) =>
    (await fetch(`${BASE_URL}/admin/categories/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(categoryData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/categories/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const faqAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/faqs`)).json(),
  getAdminAll: async () => (await fetch(`${BASE_URL}/admin/faqs`, { headers: getHeaders(true) })).json(),
  create: async (faqData) =>
    (await fetch(`${BASE_URL}/admin/faqs`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(faqData) })).json(),
  update: async (id, faqData) =>
    (await fetch(`${BASE_URL}/admin/faqs/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(faqData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/faqs/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const socialLinkAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/social-links`)).json(),
  getAdminAll: async () => (await fetch(`${BASE_URL}/admin/social-links`, { headers: getHeaders(true) })).json(),
  create: async (linkData) =>
    (await fetch(`${BASE_URL}/admin/social-links`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(linkData) })).json(),
  update: async (id, linkData) =>
    (await fetch(`${BASE_URL}/admin/social-links/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(linkData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/social-links/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};

export const bannerAPI = {
  getAll: async () => (await fetch(`${BASE_URL}/banners`)).json(),
  create: async (bannerData) =>
    (await fetch(`${BASE_URL}/admin/banners`, { method: 'POST', headers: getHeaders(true), body: JSON.stringify(bannerData) })).json(),
  update: async (id, bannerData) =>
    (await fetch(`${BASE_URL}/admin/banners/${id}`, { method: 'PUT', headers: getHeaders(true), body: JSON.stringify(bannerData) })).json(),
  delete: async (id) =>
    (await fetch(`${BASE_URL}/admin/banners/${id}`, { method: 'DELETE', headers: getHeaders(true) })).json(),
};
