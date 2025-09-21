import { defineStore } from 'pinia'
import { getOrders } from '@/api/orders'

// 订单数据缓存 TTL（毫秒）
const ORDERS_TTL = 15 * 1000

export const useOrdersStore = defineStore('orders', {
  state: () => ({ byBotId: {} as Record<number, { data: any; ts: number }>, loading: false, error: null as any }),
  getters: {
    /** 活跃订单数 */
    activeOrdersCount: (state) => (id: number) => {
      const data = state.byBotId[id]?.data || {}
      const arr = Array.isArray((data as any).orders) ? (data as any).orders : (Array.isArray((data as any).active) ? (data as any).active : [])
      return Array.isArray(arr) ? arr.length : 0
    },
    /** 历史订单数 */
    historyOrdersCount: (state) => (id: number) => {
      const data = state.byBotId[id]?.data || {}
      const arr = Array.isArray((data as any).history) ? (data as any).history : (Array.isArray((data as any).closed) ? (data as any).closed : [])
      return Array.isArray(arr) ? arr.length : 0
    }
  },
  actions: {
    async fetchByBotId(id: number, force = false) {
      const cached = this.byBotId[id]
      if (!force && cached && Date.now() - cached.ts < ORDERS_TTL) return cached.data
      this.loading = true; this.error = null
      try {
        // 默认全量。若后端无法实盘查询，也能回退返回 failed（我们支持 active=0, history=0 的降级）
        let res = await getOrders(id, { fills: 1, owned: 0, limit: 100 })
        if (!res?.data || (Array.isArray(res?.data?.orders) && res.data.orders.length===0 && Array.isArray(res?.data?.history) && res.data.history.length===0)) {
          try { res = await getOrders(id, { active: 0, history: 0, fills: 1, owned: 0, limit: 100 }) } catch (e) {}
        }
        const data = res.data || {}
        this.byBotId[id] = { data, ts: Date.now() }
        return data
      } catch (e) {
        this.error = e
        return {}
      } finally {
        this.loading = false
      }
    }
  }
})


