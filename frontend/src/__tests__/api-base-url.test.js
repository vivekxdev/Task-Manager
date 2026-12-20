import { describe, expect, it } from 'vitest';
import api, { normalizeApiBaseUrl } from '../services/api';

describe('normalizeApiBaseUrl', () => {
  it('defaults undefined, empty, whitespace, and root values to /api', () => {
    expect(normalizeApiBaseUrl(undefined)).toBe('/api');
    expect(normalizeApiBaseUrl(null)).toBe('/api');
    expect(normalizeApiBaseUrl('')).toBe('/api');
    expect(normalizeApiBaseUrl('   ')).toBe('/api');
    expect(normalizeApiBaseUrl('/')).toBe('/api');
    expect(normalizeApiBaseUrl('///')).toBe('/api');
  });

  it('normalizes relative /api paths without duplicating /api', () => {
    expect(normalizeApiBaseUrl('/api')).toBe('/api');
    expect(normalizeApiBaseUrl('/api/')).toBe('/api');
    expect(normalizeApiBaseUrl('/api///')).toBe('/api');
    expect(normalizeApiBaseUrl('/api/api')).toBe('/api');
  });

  it('appends /api to absolute HTTP(S) URLs when missing', () => {
    expect(normalizeApiBaseUrl('https://task-manager-w0ey.onrender.com'))
      .toBe('https://task-manager-w0ey.onrender.com/api');
    expect(normalizeApiBaseUrl('https://task-manager-w0ey.onrender.com/'))
      .toBe('https://task-manager-w0ey.onrender.com/api');
    expect(normalizeApiBaseUrl('http://localhost:5000'))
      .toBe('http://localhost:5000/api');
    expect(normalizeApiBaseUrl('https://proxy.example.com/taskflow'))
      .toBe('https://proxy.example.com/taskflow/api');
  });

  it('preserves existing /api suffix and collapses duplicate /api/api', () => {
    expect(normalizeApiBaseUrl('https://task-manager-w0ey.onrender.com/api'))
      .toBe('https://task-manager-w0ey.onrender.com/api');
    expect(normalizeApiBaseUrl('https://task-manager-w0ey.onrender.com/api/'))
      .toBe('https://task-manager-w0ey.onrender.com/api');
    expect(normalizeApiBaseUrl('https://task-manager-w0ey.onrender.com/api/api'))
      .toBe('https://task-manager-w0ey.onrender.com/api');
    expect(normalizeApiBaseUrl('https://proxy.example.com/taskflow/api/'))
      .toBe('https://proxy.example.com/taskflow/api');
  });

  it('keeps credentials enabled on the shared Axios instance', () => {
    expect(api.defaults.withCredentials).toBe(true);
    expect(api.defaults.baseURL).toBe(normalizeApiBaseUrl(import.meta.env.VITE_API_URL));
  });
});
