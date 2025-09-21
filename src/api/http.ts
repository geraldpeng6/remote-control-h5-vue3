import axios, { AxiosRequestConfig, AxiosResponse } from 'axios'
import { showToast } from 'vant'

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '')

const http = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: { 'Accept': 'application/json, text/plain, */*' }
})

http.interceptors.request.use((config) => {
  return config
})

http.interceptors.response.use(
  (res: AxiosResponse) => res,
  (err) => {
    const e = normalizeError(err)
    // 统一用户提示（可按需关闭）
    if (e.status === 404) showToast('接口不存在或未部署')
    else if (e.status >= 500) showToast('服务器错误，请稍后再试')
    else showToast(e.message || '请求失败')
    return Promise.reject(e)
  }
)

function normalizeError(error: any) {
  const status = error?.response?.status
  const data = error?.response?.data
  const message = data?.detail || data?.message || error?.message || 'Request error'
  return { code: error?.code || 'ERR_REQUEST', status, message, raw: error }
}

async function requestWithRetry<T = any>(config: AxiosRequestConfig, opts: { retry?: number; delay?: number } = {}) {
  const retry = opts.retry ?? (String(config.method || 'get').toLowerCase() === 'get' ? 1 : 0)
  const delay = opts.delay ?? 500
  let lastErr: any
  for (let i = 0; i <= retry; i++) {
    try { return await http.request<T>(config) } catch (e) { lastErr = e; if (i < retry) await sleep(delay) }
  }
  throw lastErr
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)) }

export default {
  get: <T=any>(url: string, config?: AxiosRequestConfig, opts?: { retry?: number; delay?: number }) => requestWithRetry<T>({ url, method: 'get', ...(config||{}) }, opts),
  post: <T=any>(url: string, data?: any, config?: AxiosRequestConfig, opts?: { retry?: number; delay?: number }) => requestWithRetry<T>({ url, method: 'post', data, ...(config||{}) }, opts),
  put: <T=any>(url: string, data?: any, config?: AxiosRequestConfig, opts?: { retry?: number; delay?: number }) => requestWithRetry<T>({ url, method: 'put', data, ...(config||{}) }, opts),
  delete: <T=any>(url: string, config?: AxiosRequestConfig, opts?: { retry?: number; delay?: number }) => requestWithRetry<T>({ url, method: 'delete', ...(config||{}) }, opts)
}
