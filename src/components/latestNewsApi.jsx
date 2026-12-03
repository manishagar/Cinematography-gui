import axios from 'axios';
export const PUBLIC_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/').replace(/\/+$/, '');
export async function getLatestNews(signal) {
  const { data } = await axios.get(`${PUBLIC_API_BASE_URL}/api/public/banners/latest-news`, { signal, timeout: 10000 });
  if (String(data?.status || '').toUpperCase() !== 'SUCCESS') throw new Error('Unable to retrieve latest news.');
  if (data.data == null) return [];
  if (!Array.isArray(data.data)) throw new Error('Invalid latest news response.');
  return data.data;
}
