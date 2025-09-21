import { defineStore } from 'pinia'
import { listBots, getBot, updateBotStatus, deleteBot, createBot } from '@/api/bots'

const TTL = 15_000

export const useBotsStore = defineStore('bots', {
  state: () => ({ list: [] as any[], byId: {} as Record<number, any>, tsList: 0, loading: false, error: null as any }),
  actions: {
    async fetchList(force = false){
      if (!force && Date.now() - this.tsList < TTL) return this.list
      this.loading = true; this.error = null
      try {
        const res = await listBots()
        const arr = Array.isArray(res.data) ? res.data : []
        this.list = arr
        const map: Record<number, any> = {}
        arr.forEach(b => { map[b.id] = b })
        this.byId = map
        this.tsList = Date.now()
        return this.list
      } catch (e) {
        this.error = e
        this.list = []
        return []
      } finally {
        this.loading = false
      }
    },
    async fetchOne(id: number, force = false){
      const cached = this.byId[id]
      if (!force && cached) return cached
      const res = await getBot(id)
      this.byId[id] = res.data
      return res.data
    },
    async setStatus(id: number, status: number){
      await updateBotStatus(id, status)
      await this.fetchOne(id, true)
    },
    async remove(id: number){
      await deleteBot(id)
      this.list = this.list.filter(b => b.id !== id)
      delete this.byId[id]
    },
    async create(payload: any){
      const res = await createBot(payload)
      this.tsList = 0
      await this.fetchList(true)
      return res.data
    }
  }
})
