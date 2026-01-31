import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API
export const authAPI = {
  googleLogin: async (token: string) => {
    const response = await api.post('/api/auth/google', { token });
    return response.data;
  },
  register: async (email: string, password: string, name?: string) => {
    const response = await api.post('/api/auth/register', { email, password, name });
    return response.data;
  },
  login: async (email: string, password: string) => {
    const response = await api.post('/api/auth/login', { email, password });
    return response.data;
  },
  getCurrentUser: async () => {
    const response = await api.get('/api/auth/me');
    return response.data;
  },
};

// Email API
export interface ScheduleEmailData {
  from?: string;
  to?: string;
  subject: string;
  body: string;
  startTime: string;
  delayBetweenEmails: number;
  hourlyLimit: number;
  recipients?: File;
}

export const emailAPI = {
  scheduleEmails: async (data: ScheduleEmailData) => {
    const formData = new FormData();
    formData.append('subject', data.subject);
    formData.append('body', data.body);
    formData.append('startTime', data.startTime);
    formData.append('delayBetweenEmails', data.delayBetweenEmails.toString());
    formData.append('hourlyLimit', data.hourlyLimit.toString());
    
    // If recipients file is provided, use it
    if (data.recipients) {
      formData.append('recipients', data.recipients);
    } else if (data.to) {
      // Send comma-separated emails directly
      formData.append('to', data.to);
    }

    const response = await api.post('/api/emails/schedule', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  scheduleEmailsWithFormData: async (formData: FormData) => {
    const response = await api.post('/api/emails/schedule', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  getScheduledEmails: async (filters?: { status?: string; recipient?: string; startDate?: string; endDate?: string; archived?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.recipient) params.append('recipient', filters.recipient);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.archived !== undefined) params.append('archived', filters.archived.toString());
    
    const response = await api.get(`/api/emails/scheduled?${params.toString()}`);
    return response.data;
  },
  getSentEmails: async (filters?: { status?: string; recipient?: string; startDate?: string; endDate?: string; archived?: boolean }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.recipient) params.append('recipient', filters.recipient);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    if (filters?.archived !== undefined) params.append('archived', filters.archived.toString());
    
    const response = await api.get(`/api/emails/sent?${params.toString()}`);
    return response.data;
  },
  getArchivedEmails: async () => {
    const response = await api.get('/api/emails/archived');
    return response.data;
  },
  getStarredEmails: async () => {
    const response = await api.get('/api/emails/starred');
    return response.data;
  },
  getEmailStats: async () => {
    const response = await api.get('/api/emails/stats');
    return response.data;
  },
  starEmail: async (id: number, starred: boolean) => {
    const response = await api.patch(`/api/emails/${id}/star`, { starred });
    return response.data;
  },
  archiveEmail: async (id: number, archived: boolean) => {
    const response = await api.patch(`/api/emails/${id}/archive`, { archived });
    return response.data;
  },
  deleteEmail: async (id: number) => {
    const response = await api.delete(`/api/emails/${id}`);
    return response.data;
  },
};
