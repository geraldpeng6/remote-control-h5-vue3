<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NavBar, Cell, CellGroup, Button, Switch, showToast } from 'vant'
import { fetchMarketReport } from '@/api/actions'

type Row = { exchange: string; market: string; tf_first: string; ohlc_count: number; best_bid: number|null; best_ask: number|null; time: string }
const loading = ref(false)
const data = ref<Row[]>([])
const lastUpdated = ref<string>('')
const autoRefresh = ref<boolean>(true)
const intervalSec = ref<number>(Number(import.meta.env.VITE_MARKET_INTERVAL || 15))
const refreshDisabled = ref<boolean>(false)
const errMsg = ref<string>('')
const exInput = ref<string>('binance,okx,bybit,coinbase')
const symbolInput = ref<string>('DOGE-USDT')
let timer: number | null = null
const route = useRoute()
const router = useRouter()
let debounceTimer: any = null

let busy = false
async function load(){
  if (busy) return
  busy = true
  loading.value = true
  try {
    const params:any = {}
    if (exInput.value) params.ex = exInput.value
    if (symbolInput.value) params.symbol = symbolInput.value
    const res = await fetchMarketReport(params, { retry: 2, delay: 800 })
    data.value = Array.isArray(res.data) ? res.data : []
    lastUpdated.value = new Date().toLocaleString()
    errMsg.value = ''
  } finally {
    loading.value = false
    busy = false
  }
}

onMounted(load)

function applyAuto(){
  if (timer){ clearInterval(timer as any); timer = null }
  if (autoRefresh.value){
    timer = setInterval(() => { load() }, Math.max(5, Number(intervalSec.value || 15)) * 1000) as unknown as number
  }
  try {
    localStorage.setItem('market.autoRefresh', String(autoRefresh.value))
    localStorage.setItem('market.intervalSec', String(intervalSec.value))
  } catch (_) {}
}

onMounted(applyAuto)
onUnmounted(() => { if (timer){ clearInterval(timer as any); timer = null } })

// persist filters
onMounted(() => {
  try {
    // URL first
    const qex = route.query && route.query.ex ? String(route.query.ex) : ''
    const qsym = route.query && route.query.symbol ? String(route.query.symbol) : ''
    if (qex) exInput.value = qex
    if (qsym) symbolInput.value = qsym
    // fallback localStorage
    if (!qex){ const ex = localStorage.getItem('market.ex'); if (ex) exInput.value = ex }
    if (!qsym){ const sym = localStorage.getItem('market.symbol'); if (sym) symbolInput.value = sym }
    // auto refresh & interval
    const auto = localStorage.getItem('market.autoRefresh'); if (auto) autoRefresh.value = auto === 'true'
    const interval = localStorage.getItem('market.intervalSec'); if (interval) intervalSec.value = Number(interval)
  } catch (_) {}
})
function syncQuery(){
  const next:any = { ...(route.query || {}) }
  if (exInput.value) { next.ex = exInput.value } else { delete next.ex }
  if (symbolInput.value) { next.symbol = symbolInput.value } else { delete next.symbol }
  router.replace({ query: next })
}
function scheduleRefresh(){ if (debounceTimer){ clearTimeout(debounceTimer) }; debounceTimer = setTimeout(() => { load() }, 500) }
watch(exInput, (v) => { try { if (v) localStorage.setItem('market.ex', v); else localStorage.removeItem('market.ex') } catch(_) {} ; syncQuery(); scheduleRefresh() })
watch(symbolInput, (v) => { try { if (v) localStorage.setItem('market.symbol', v); else localStorage.removeItem('market.symbol') } catch(_) {} ; syncQuery(); scheduleRefresh() })

function resetFilters(){
  exInput.value = ''
  symbolInput.value = ''
  try { localStorage.removeItem('market.ex'); localStorage.removeItem('market.symbol') } catch (_) {}
  const next:any = { ...(route.query || {}) }
  delete next.ex; delete next.symbol
  router.replace({ query: next })
  load()
}

function setExPreset(s:string){ exInput.value = s }
function setSymPreset(s:string){ symbolInput.value = s }

function toCSV(rows: Row[]): string {
  const header = ['exchange','market','tf_first','ohlc_count','best_bid','best_ask','time']
  const lines = [header.join(',')]
  for (const r of rows){
    const vals = [r.exchange, r.market, r.tf_first, String(r.ohlc_count),
      r.best_bid == null ? '' : String(r.best_bid), r.best_ask == null ? '' : String(r.best_ask), r.time]
    lines.push(vals.map(v => String(v).replace(/"/g,'\"')).join(','))
  }
  return lines.join('\n')
}

function exportCSV(){
  const csv = toCSV(data.value)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `market-report-${Date.now()}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function copyJSON(){
  try {
    await navigator.clipboard.writeText(JSON.stringify(data.value, null, 2))
    showToast('已复制')
  } catch (e){
    showToast('复制失败')
  }
}
</script>

<template>
  <div>
    <NavBar title="市场快照" left-text="返回" left-arrow @click-left="$router.back()" />
    <div style="padding:10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
        <span style="font-size:12px; color:#666;">交易所</span>
        <input v-model="exInput" placeholder="binance,okx,bybit,coinbase" style="font-size:12px; padding:4px 6px; width:190px;" />
        <span style="font-size:12px; color:#666;">符号</span>
        <input v-model="symbolInput" placeholder="DOGE-USDT" style="font-size:12px; padding:4px 6px; width:120px;" />
        <div style="font-size:12px; color:#888;">上次更新：{{ lastUpdated || '-' }}</div>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span style="font-size:12px; color:#666;">自动刷新</span>
        <Switch v-model="autoRefresh" size="18px" @change="applyAuto" />
        <span style="font-size:12px; color:#666;">间隔(秒)</span>
        <select v-model="intervalSec" @change="applyAuto" style="font-size:12px; padding:2px 4px;">
          <option :value="5">5</option>
          <option :value="15">15</option>
          <option :value="30">30</option>
          <option :value="60">60</option>
        </select>
        <Button size="small" @click="copyJSON">复制JSON</Button>
        <Button size="small" @click="exportCSV">导出CSV</Button>
        <Button size="small" plain @click="resetFilters">重置筛选</Button>
        <Button size="small" type="primary" :loading="loading" :disabled="refreshDisabled" @click="() => { if (refreshDisabled) return; refreshDisabled = true; setTimeout(()=>{refreshDisabled=false},1000); load() }">刷新</Button>
      </div>
    </div>
    <CellGroup inset>
      <div v-if="errMsg" style="margin:6px 16px; color:#d93025; font-size:12px;">{{ errMsg }}</div>
      <Cell v-for="(r,idx) in data" :key="idx" :title="r.exchange + ' ' + r.market" :label="`TF ${r.tf_first}  OHLC ${r.ohlc_count}  Bid ${r.best_bid ?? '-'}  Ask ${r.best_ask ?? '-'}`">
        <template #value>{{ new Date(r.time).toLocaleString() }}</template>
      </Cell>
    </CellGroup>
    <div style="padding:0 10px 10px; display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
      <span style="font-size:12px; color:#666;">交易所预设:</span>
      <Button size="mini" plain @click="setExPreset('binance,okx,bybit,coinbase')">All</Button>
      <Button size="mini" plain @click="setExPreset('binance')">Binance</Button>
      <Button size="mini" plain @click="setExPreset('okx')">OKX</Button>
      <Button size="mini" plain @click="setExPreset('bybit')">Bybit</Button>
      <Button size="mini" plain @click="setExPreset('coinbase')">Coinbase</Button>
      <span style="width:12px;"></span>
      <span style="font-size:12px; color:#666;">符号预设:</span>
      <Button size="mini" plain @click="setSymPreset('BTC-USDT')">BTC-USDT</Button>
      <Button size="mini" plain @click="setSymPreset('ETH-USDT')">ETH-USDT</Button>
      <Button size="mini" plain @click="setSymPreset('DOGE-USDT')">DOGE-USDT</Button>
      <Button size="mini" plain @click="setSymPreset('BTC-USD')">BTC-USD</Button>
    </div>
  </div>
  </template>

<style scoped>
</style>


