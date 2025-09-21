import { defineStore } from 'pinia'
import { fetchSymbols } from '@/api/symbols'

// 交易所交易对缓存 TTL（毫秒）
const SYMBOLS_TTL = 10 * 60 * 1000

// 并发去重：相同 exchange 同时发起仅保留一个请求
const pending: Record<string, Promise<any[]>> = {}

export const useSymbolsStore = defineStore('symbols', {
  state: () => ({
    // 缓存结构：{ [exchange]: { list, updatedAt } }
    cache: {} as Record<string, { list: any[]; updatedAt: number }>,
    error: null as any,
    loading: false
  }),
  actions: {
    async getSymbols(exchange: string, force = false): Promise<any[]> {
      const key = (exchange || '').toLowerCase()
      const now = Date.now()
      const cached = this.cache[key]
      if (!force && cached && now - cached.updatedAt < SYMBOLS_TTL) {
        return cached.list
      }
      if (pending[key]) return pending[key]
      this.loading = true; this.error = null
      pending[key] = (async () => {
        try {
          const list = await fetchSymbols(key)
          this.cache[key] = { list, updatedAt: now }
          return list
        } catch (e) {
          this.error = e
          return []
        } finally {
          this.loading = false
          delete pending[key]
        }
      })()
      return pending[key]
    }
  }
})


