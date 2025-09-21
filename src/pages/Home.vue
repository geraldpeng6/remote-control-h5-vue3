<script setup>
import { ref, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NavBar, Button, Switch } from 'vant'
import { fetchMarketReport, fetchOverview } from '@/api/actions'
import { useRoute, useRouter } from 'vue-router'
import BotList from '@/components/BotList.vue'

const { t } = useI18n()
function titleByLang(){
  const lang = (navigator.language || '').toLowerCase()
  return lang.startsWith('zh') ? '远程控制台' : 'Remote Console'
}

const briefLoading = ref(false)
const briefUpdated = ref('')
const brief = ref([])
const briefAuto = ref(true)
const briefIntervalSec = ref(Number(import.meta.env.VITE_MARKET_HOME_INTERVAL || 20))
const briefBtnDisabled = ref(false)
let briefTimer = null
const briefErr = ref('')
const briefExInput = ref('binance,okx,bybit,coinbase')
const briefSymbolInput = ref('DOGE-USDT')
const route = useRoute()
const router = useRouter()
let briefDebounce = null

const live = ref([])
async function loadLive(){
  try{ const res = await fetchOverview(); live.value = Array.isArray(res?.data) ? res.data : [] } catch(_){}
}

let briefBusy = false
async function loadBrief(){
  if (briefBusy) return
  briefBusy = true
  briefLoading.value = true
  try{
    const params = {}
    if (briefExInput.value) params.ex = briefExInput.value
    if (briefSymbolInput.value) params.symbol = briefSymbolInput.value
    const res = await fetchMarketReport(params, { retry: 2, delay: 800 })
    const rows = Array.isArray(res?.data) ? res.data : []
    brief.value = rows.slice(0, 4)
    briefUpdated.value = new Date().toLocaleString()
    briefErr.value = ''
  } catch (e) {
    try { briefErr.value = (e && (e.message || e.raw?.message)) || '加载失败' } catch (_) { briefErr.value = '加载失败' }
  } finally {
    briefLoading.value = false
    briefBusy = false
  }
}

onMounted(loadBrief)
onMounted(loadLive)
onMounted(() => {
  if (briefTimer){ clearInterval(briefTimer); briefTimer = null }
  if (briefAuto.value){ briefTimer = setInterval(() => loadBrief(), Math.max(5, Number(briefIntervalSec.value||20))*1000) }
})

// URL/localStorage sync
onMounted(() => {
  try {
    const qex = route.query && route.query.ex ? String(route.query.ex) : ''
    const qsym = route.query && route.query.symbol ? String(route.query.symbol) : ''
    if (qex) briefExInput.value = qex
    if (qsym) briefSymbolInput.value = qsym
    if (!qex){ const ex = localStorage.getItem('home.ex'); if (ex) briefExInput.value = ex }
    if (!qsym){ const sym = localStorage.getItem('home.symbol'); if (sym) briefSymbolInput.value = sym }
    // auto refresh & interval
    const auto = localStorage.getItem('home.autoRefresh'); if (auto) briefAuto.value = auto === 'true'
    const interval = localStorage.getItem('home.intervalSec'); if (interval) briefIntervalSec.value = Number(interval)
  } catch (_) {}
})
function syncHomeQuery(){
  const next = { ...(route.query || {}) }
  if (briefExInput.value) { next.ex = briefExInput.value } else { delete next.ex }
  if (briefSymbolInput.value) { next.symbol = briefSymbolInput.value } else { delete next.symbol }
  router.replace({ query: next })
}
function resetBriefFilters(){
  briefExInput.value = ''
  briefSymbolInput.value = ''
  try { localStorage.removeItem('home.ex'); localStorage.removeItem('home.symbol') } catch(_) {}
  const next = { ...(route.query || {}) }
  delete next.ex; delete next.symbol
  router.replace({ query: next })
  loadBrief()
}
watch(briefExInput, (v) => { try { if (v) localStorage.setItem('home.ex', v); else localStorage.removeItem('home.ex') } catch(_) {} ; syncHomeQuery() })
watch(briefSymbolInput, (v) => { try { if (v) localStorage.setItem('home.symbol', v); else localStorage.removeItem('home.symbol') } catch(_) {} ; syncHomeQuery() })

watch(briefExInput, () => { if (briefDebounce){ clearTimeout(briefDebounce) } ; briefDebounce=setTimeout(()=>loadBrief(), 500) })
watch(briefSymbolInput, () => { if (briefDebounce){ clearTimeout(briefDebounce) } ; briefDebounce=setTimeout(()=>loadBrief(), 500) })
</script>

<template>
  <div>
    <NavBar :title="titleByLang()" />
    <div class="card" style="margin:10px 0; display:flex; gap:8px; justify-content:flex-end;">
      <Button size="small" @click="$router.push({ name:'market' })">市场快照</Button>
      <Button size="small" type="primary" @click="$router.push({ name:'create' })">{{ t('home.create') }}</Button>
    </div>
    <div class="card" style="position:sticky; top:0; z-index:5; background:#fff; margin:10px 0; padding:10px; border:1px solid #eee; border-radius:8px;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <div style="font-weight:600;">市场概览</div>
        <div style="display:flex; gap:6px; align-items:center;">
          <span style="font-size:12px; color:#888;">{{ briefUpdated || '-' }}</span>
          <span style="font-size:12px; color:#666;">自动刷新</span>
<Switch v-model="briefAuto" size="18px" @change="()=>{ if (briefTimer){ clearInterval(briefTimer); briefTimer=null }; if (briefAuto){ briefTimer=setInterval(()=>loadBrief(), Math.max(5, Number(briefIntervalSec||20))*1000) }; try { localStorage.setItem('home.autoRefresh', String(briefAuto)) } catch(_) {} }" />
          <span style="font-size:12px; color:#666;">间隔(秒)</span>
<select v-model="briefIntervalSec" @change="()=>{ if (briefTimer){ clearInterval(briefTimer); briefTimer=null }; if (briefAuto){ briefTimer=setInterval(()=>loadBrief(), Math.max(5, Number(briefIntervalSec||20))*1000) }; try { localStorage.setItem('home.intervalSec', String(briefIntervalSec)) } catch(_) {} }" style="font-size:12px; padding:2px 4px;">
            <option :value="5">5</option>
            <option :value="15">15</option>
            <option :value="30">30</option>
            <option :value="60">60</option>
          </select>
          <Button size="mini" plain :loading="briefLoading" :disabled="briefBtnDisabled" @click="()=>{ if (briefBtnDisabled) return; briefBtnDisabled=true; setTimeout(()=>briefBtnDisabled=false, 1000); loadBrief() }">刷新</Button>
          <Button size="mini" type="primary" plain @click="$router.push({ name:'market' })">查看详情</Button>
        </div>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-top:6px;">
        <span style="font-size:12px; color:#666;">交易所</span>
        <input v-model="briefExInput" placeholder="binance,okx,bybit,coinbase" style="font-size:12px; padding:4px 6px; width:190px;" />
        <span style="font-size:12px; color:#666;">符号</span>
        <input v-model="briefSymbolInput" placeholder="DOGE-USDT" style="font-size:12px; padding:4px 6px; width:120px;" />
      </div>
      <div v-if="briefErr" style="margin-top:6px; color:#d93025; font-size:12px;">{{ briefErr }}</div>
      <div v-if="brief.length" style="margin-top:8px; display:grid; grid-template-columns: 1fr; gap:6px;">
        <div v-for="(r, i) in brief" :key="i" style="display:flex; justify-content:space-between; font-size:13px;">
          <div>{{ r.exchange }} {{ r.market }}</div>
          <div>Bid {{ r.best_bid ?? '-' }} / Ask {{ r.best_ask ?? '-' }}</div>
        </div>
      </div>
      <div v-if="live.length" class="muted" style="font-size:12px; margin-top:8px;">
        正在监听：
        <span v-for="(v, i) in live" :key="i" style="margin-right:8px;">{{ v.exchange }} {{ v.symbol }}</span>
      </div>
    </div>
    <BotList />
  </div>
</template>

<style>
</style>
