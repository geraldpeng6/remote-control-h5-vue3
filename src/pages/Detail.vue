<script setup>
import { onMounted, onUnmounted, ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBotsStore } from '@/store/bots'
import { useOrdersStore } from '@/store/orders'
import UiState from '@/components/ui/UiState.vue'
import JsonView from '@/components/JsonView.vue'
import { Button, Tag, Cell, CellGroup, NavBar } from 'vant'
import { useI18n } from 'vue-i18n'
import { showToast } from 'vant'
import { postAction } from '@/api/actions'

// 详情页：展示单个机器人配置、订单；支持状态操作与配置读写
const route = useRoute()
const router = useRouter()
const id = Number(route.params.id || route.query.id)
const bots = useBotsStore()
const ordersStore = useOrdersStore()
const bot = ref(null)
const orders = ref({})
const loading = ref(true)
const saving = ref(false)
const errorText = ref('')
const { t } = useI18n()

const activeList = computed(() => {
  const d = (orders.value || {})
  return Array.isArray(d.orders) ? d.orders : (Array.isArray(d.active) ? d.active : [])
})
const historyList = computed(() => {
  const d = (orders.value || {})
  return Array.isArray(d.history) ? d.history : (Array.isArray(d.closed) ? d.closed : [])
})

// 排序：按时间倒序（新 → 旧）
function timeValue(o){ return toMs(pickOrderTime(o)) || 0 }
const activeSorted = computed(() => (Array.isArray(activeList.value) ? [...activeList.value].sort((a,b)=>timeValue(b)-timeValue(a)) : []))
const historySorted = computed(() => (Array.isArray(historyList.value) ? [...historyList.value].sort((a,b)=>timeValue(b)-timeValue(a)) : []))
const allList = computed(() => {
  const a = Array.isArray(activeList.value) ? activeList.value : []
  const h = Array.isArray(historyList.value) ? historyList.value : []
  return [...a, ...h]
})
const allSorted = computed(() => (Array.isArray(allList.value) ? [...allList.value].sort((a,b)=>timeValue(b)-timeValue(a)) : []))
const failedList = computed(() => {
  const d = (orders.value || {})
  return Array.isArray(d.failed) ? d.failed : []
})
const failedSorted = computed(() => (Array.isArray(failedList.value) ? [...failedList.value].sort((a,b)=>{
  const ta = toMs((a && (a.time || a.t || a.ts || a.T || a.E)) || 0) || 0
  const tb = toMs((b && (b.time || b.t || b.ts || b.T || b.E)) || 0) || 0
  return tb - ta
}) : []))

// 过滤：方向与状态
const filterSide = ref('ALL') // ALL | BUY | SELL
const filterStatus = ref('ALL') // ALL | FILLED | OPEN | CANCELED
function normStatus(s){
  const k = String(s || '').toLowerCase()
  if (k === 'filled') return 'filled'
  if (k === 'partiallyfilled' || k === 'new') return 'open'
  if (k === 'canceled' || k === 'cancelled') return 'canceled'
  return 'other'
}
function passFilters(o){
  const sideOk = filterSide.value === 'ALL' || String(o?.side || '').toUpperCase() === filterSide.value
  const st = normStatus(o?.status)
  const statusOk = (
    filterStatus.value === 'ALL' ||
    (filterStatus.value === 'FILLED' && st === 'filled') ||
    (filterStatus.value === 'OPEN' && st === 'open') ||
    (filterStatus.value === 'CANCELED' && st === 'canceled')
  )
  return sideOk && statusOk
}
const activeFiltered = computed(() => activeSorted.value.filter(passFilters))
const historyFiltered = computed(() => historySorted.value.filter(passFilters))
const allFiltered = computed(() => allSorted.value.filter(passFilters))

// 状态映射（颜色 + 中文解释）
function statusTypeOf(s){
  const k = (s || '').toString().toLowerCase()
  if (k === 'filled') return 'success'
  if (k === 'partiallyfilled') return 'warning'
  if (k === 'canceled' || k === 'cancelled' || k === 'rejected' || k === 'expired') return 'danger'
  return 'primary'
}
function statusZh(s){
  const k = (s || '').toString().toLowerCase()
  const map = {
    new: '新建（待成交）',
    partiallyfilled: '部分成交',
    filled: '完全成交',
    canceled: '已撤单',
    cancelled: '已撤单',
    pending_cancel: '撤单中',
    expired: '已过期',
    rejected: '被拒绝'
  }
  return map[k] || '未知状态'
}

function sideTypeOf(s){
  const k = String(s || '').toUpperCase()
  if (k === 'BUY' || k === 'LONG') return 'success'
  if (k === 'SELL' || k === 'SHORT') return 'danger'
  return 'primary'
}

// 订单项展开状态：使用稳定 key，避免排序变化导致错位
const expandA = ref({})
const expandH = ref({})
const expandAllMap = ref({})
function orderKey(o, idx, group){
  const oid = (o && (o.orderId ?? o.id ?? o.clientOrderId)) || ''
  const t = pickOrderTime(o) || ''
  const sy = (o && o.symbol) || ''
  const base = `${group}-${sy}-${oid}-${t}`
  return base || `${group}-idx-${idx}`
}
function toggleA(k){ expandA.value[k] = !expandA.value[k] }
function toggleH(k){ expandH.value[k] = !expandH.value[k] }
function toggleAllK(k){ expandAllMap.value[k] = !expandAllMap.value[k] }

// 配置 JSON 展开/收起
// 折叠持久化（按 bot id 单独保存）
const confExpanded = ref(true)
function toggleConf(){ confExpanded.value = !confExpanded.value }

// 订单卡片折叠
const ordersExpanded = ref(true)
function toggleOrders(){ ordersExpanded.value = !ordersExpanded.value }
const subAExpanded = ref(false)
const subHExpanded = ref(false)
const subFExpanded = ref(false)
const subAllExpanded = ref(true)

// 选择订单时间字段并格式化为北京时间
function pickOrderTime(o){
  return (o && (o.time ?? o.transactTime ?? o.updateTime ?? o.T ?? o.E ?? (o.t!=null ? (Number(o.t) < 1e12 ? Number(o.t)*1000 : Number(o.t)) : null))) ?? null
}
function toMs(val){
  const n = Number(val)
  if (!Number.isFinite(n)) return null
  return n < 1e12 ? n * 1000 : n
}
function formatBjTime(val){
  const ms = toMs(val)
  if (!ms) return ''
  try {
    const s = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false
    }).format(new Date(ms))
    return s.replace(/\//g, '-')
  } catch (e) {
    return new Date(ms).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  }
}

// 当 price=0（如市价单）时展示 avgPrice 或按成交额/成交量计算
function priceDisplay(o){
  if (!o) return '—'
  // 真实成交价优先：来自 lastPrice/L 或 fills
  const lp = Number(o.lastPrice ?? o.L)
  if (Number.isFinite(lp) && lp > 0) return String(lp)
  // 若提供 fills，则用最后一笔成交价
  if (Array.isArray(o.fills) && o.fills.length > 0){
    const fp = Number(o.fills[o.fills.length - 1]?.price)
    if (Number.isFinite(fp) && fp > 0) return String(o.fills[o.fills.length - 1].price)
  }
  // 未成交则显示委托价
  const price = Number(o.price)
  if (Number.isFinite(price) && price > 0) return String(o.price)
  return '—'
}

function isMarket(o){ return String(o?.type || '').toUpperCase() === 'MARKET' }
function getExecutedQty(o){
  const v = Number(o?.executedQty ?? o?.executed_qty ?? o?.executedQuantity ?? Math.abs(Number(o?.filled)))
  return Number.isFinite(v) ? v : null
}
function getCumQuote(o){
  const v = Number(o?.cummulativeQuoteQty ?? o?.cumQuote ?? o?.cumQtyQuote ?? o?.cumulativeQuoteQty ?? o?.cost)
  return Number.isFinite(v) ? v : null
}

function sideOf(o){
  const s = String(o?.side || '').toUpperCase()
  if (s === 'BUY' || s === 'LONG' || s === 'SELL' || s === 'SHORT') return s
  const amt = Number(o?.amount ?? o?.filled ?? 0)
  if (Number.isFinite(amt) && amt !== 0) return amt > 0 ? 'BUY' : 'SELL'
  return ''
}
function fmtNum(n, dp = 8){ if (!Number.isFinite(n)) return ''; return String(Number(n.toFixed(dp))) }

// 初始化折叠状态（本地持久化）
try {
  const cv = localStorage.getItem('detail_conf_'+id)
  if (cv === '0') confExpanded.value = false
  const ov = localStorage.getItem('detail_orders_'+id)
  if (ov === '0') ordersExpanded.value = false
} catch (e) {}
watch(confExpanded, v => { try { localStorage.setItem('detail_conf_'+id, v ? '1':'0') } catch (e) {} })
watch(ordersExpanded, v => { try { localStorage.setItem('detail_orders_'+id, v ? '1':'0') } catch(e){} })
try {
  const sa = localStorage.getItem('detail_orders_a_'+id); if (sa==='0') subAExpanded.value=false
  const sh = localStorage.getItem('detail_orders_h_'+id); if (sh==='0') subHExpanded.value=false
  const sf = localStorage.getItem('detail_orders_f_'+id); if (sf==='0') subFExpanded.value=false
  const sall = localStorage.getItem('detail_orders_all_'+id); if (sall==='0') subAllExpanded.value=false
} catch(e){}
watch(subAExpanded, v => { try { localStorage.setItem('detail_orders_a_'+id, v ? '1':'0') } catch(e){} })
watch(subHExpanded, v => { try { localStorage.setItem('detail_orders_h_'+id, v ? '1':'0') } catch(e){} })
watch(subFExpanded, v => { try { localStorage.setItem('detail_orders_f_'+id, v ? '1':'0') } catch(e){} })
watch(subAllExpanded, v => { try { localStorage.setItem('detail_orders_all_'+id, v ? '1':'0') } catch(e){} })

// 复制 ID
async function copy(text){ try { await navigator.clipboard.writeText(String(text || '')); showToast('已复制'); } catch(e){ try{ const ta=document.createElement('textarea'); ta.value=String(text||''); document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); showToast('已复制'); } catch(e2){ showToast('复制失败') } } }

// 批量展开/收起
function expandAll(group, expand){
  if (group === 'a'){
    for (const [idx, o] of (activeFiltered.value || []).entries()){
      const k = orderKey(o, idx, 'a')
      expandA.value[k] = !!expand
    }
  } else if (group === 'h'){
    for (const [idx, o] of (historyFiltered.value || []).entries()){
      const k = orderKey(o, idx, 'h')
      expandH.value[k] = !!expand
    }
  } else if (group === 'all'){
    for (const [idx, o] of (allFiltered.value || []).entries()){
      const k = orderKey(o, idx, 'all')
      expandAllMap.value[k] = !!expand
    }
  }
}

// 自动刷新
const autoRefresh = ref(false)
let refreshTimer = null
function applyAutoRefresh(){
  if (refreshTimer){ clearInterval(refreshTimer); refreshTimer = null }
  if (autoRefresh.value){
    refreshTimer = setInterval(() => { loadAll(true) }, 15000)
  }
}
try {
  const ar = localStorage.getItem('detail_autorefresh_'+id); if (ar==='1') autoRefresh.value = true
} catch(e){}
watch(autoRefresh, v => { try { localStorage.setItem('detail_autorefresh_'+id, v ? '1':'0') } catch(e){}; applyAutoRefresh() })
onMounted(() => { applyAutoRefresh() })
onUnmounted(() => { if (refreshTimer){ clearInterval(refreshTimer); refreshTimer = null } })

// 返回

async function loadAll(force = false){
  loading.value = true; errorText.value = ''
  try {
    bot.value = await bots.fetchOne(id, force)
    orders.value = await ordersStore.fetchByBotId(id, force)
  } catch (e) {
    errorText.value = (e && e.message) || '加载失败'
  } finally { loading.value = false }
}

async function setStatus(s){ await bots.setStatus(id, s); await loadAll(true) }
let actionBusy = false
let actionCooldown = false
async function onCancelAll(){
  if (actionBusy || actionCooldown) return
  actionBusy = true; actionCooldown = true; setTimeout(()=>{ actionCooldown=false }, 1000)
  try { await postAction({ id, action:'cancel_all' }); showToast('已提交取消全部'); await loadAll(true) } catch(e){ const msg=(e&& (e.message||e.raw?.message||e.raw?.response?.data?.detail))||''; showToast(msg?('失败：'+msg):'取消失败') } finally { actionBusy=false }
}
async function onClosePos(){
  if (actionBusy || actionCooldown) return
  actionBusy = true; actionCooldown = true; setTimeout(()=>{ actionCooldown=false }, 1000)
  try { await postAction({ id, action:'close_pos' }); showToast('已提交平仓'); await loadAll(true) } catch(e){ const msg=(e&& (e.message||e.raw?.message||e.raw?.response?.data?.detail))||''; showToast(msg?('失败：'+msg):'平仓失败') } finally { actionBusy=false }
}
const levInput = ref('')
try { const savedLev = localStorage.getItem('detail_lev_'+id); if (savedLev) levInput.value = savedLev } catch(_){}
watch(levInput, v => { try { localStorage.setItem('detail_lev_'+id, String(v||'')) } catch(_){} })
async function onSetLev(){
  const n = parseInt(String(levInput.value || '1'), 10)
  if (!Number.isFinite(n) || n <= 0) return showToast('无效杠杆')
  try {
    const res = await postAction({ id, action:'set_leverage', leverage: n })
    if (res && (res.data?.ok || String(res.status).startsWith('2'))){
      showToast('杠杆设置成功')
      await loadAll(true)
    } else {
      const msg = (res?.data?.detail || '')
      showToast(msg ? ('失败：'+msg) : '设置失败')
    }
  } catch(e){
    const msg = (e && (e.message || e.raw?.message || e.raw?.response?.data?.detail)) || ''
    showToast(msg ? ('失败：'+msg) : '设置失败')
  }
}
async function removeBot(){
  const ok = window.confirm('确定删除该机器人吗？')
  if (!ok) return
  await bots.remove(id)
  router.replace({ name: 'home' })
}

onMounted(() => { loadAll(true) })
</script>

<template>
  <div class="detail">
    <NavBar left-arrow @click-left="$router.replace({ name:'home' })" />
    <UiState v-if="loading" type="loading" />
    <div v-else>
      <div v-if="errorText" class="err card">{{ errorText }}</div>
      <div v-else>
        <!-- 顶部信息与操作 -->
        <div class="card" style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div class="section-title">机器人 #{{ id }}</div>
              <div class="muted" style="font-size:12px;">{{ bot?.conf_api?.name || bot?.conf_api?.tag || '未命名' }}</div>
            </div>
            <div>
              <Tag :type="bot?.status===1?'success':(bot?.status===2?'warning':(bot?.status===3?'danger':'default'))">
                {{ bot?.status===1?'运行中':bot?.status===2?'暂停':bot?.status===3?'停止':'未启动' }}
              </Tag>
            </div>
          </div>
          <div style="display:flex; gap:8px; margin-top:10px; flex-wrap: wrap;">
            <Button type="primary" size="small" :disabled="actionBusy" @click="setStatus(1)">启动</Button>
            <Button type="warning" size="small" :disabled="actionBusy" @click="setStatus(2)">暂停</Button>
            <Button type="danger" size="small" :disabled="actionBusy" @click="setStatus(3)">停止</Button>
            <Button type="danger" size="small" :disabled="actionBusy" @click="removeBot">删除</Button>
            <Button size="small" :disabled="actionBusy" @click="loadAll(true)">刷新</Button>
            <Button size="small" type="danger" :loading="actionBusy" :disabled="actionBusy||actionCooldown" @click="onCancelAll">取消全部</Button>
            <Button size="small" type="warning" :loading="actionBusy" :disabled="actionBusy||actionCooldown" @click="onClosePos">平仓</Button>
            <div style="display:flex; align-items:center; gap:6px;">
              <input v-model="levInput" placeholder="杠杆(整数)" style="width:90px;font-size:12px;padding:4px 6px;" />
              <Button size="small" type="primary" :loading="actionBusy" :disabled="actionBusy||!levInput" @click="onSetLev">设置杠杆</Button>
            </div>
          </div>
        </div>

        <!-- 配置（JSON） 只读展示 - 上移至订单之前；标题可点击展开/收起 -->
        <div class="card" style="margin-bottom:12px;">
          <div class="section-title" @click="toggleConf" style="cursor:pointer;">
            <span style="display:inline-block;width:1em;">{{ confExpanded ? '▾' : '▸' }}</span>{{ t('detail.conf') }}
          </div>
          <div v-show="confExpanded">
            <JsonView :data="bot" />
          </div>
        </div>

        <!-- 订单列表 -->
        <div class="card" style="margin-bottom:12px;">
          <div class="section-title" @click="toggleOrders" style="cursor:pointer;">
            <span style="display:inline-block;width:1em;">{{ ordersExpanded ? '▾' : '▸' }}</span>订单
          </div>
          <div v-show="ordersExpanded" class="muted" style="font-size:12px;margin-bottom:6px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            <span>全部 {{ allFiltered.length }} ｜ 活跃 {{ activeFiltered.length }} ｜ 历史 {{ historyFiltered.length }}</span>
            <span>方向：</span>
            <Button size="small" :type="filterSide==='ALL'?'primary':'default'" @click.stop="filterSide='ALL'">全部</Button>
            <Button size="small" :type="filterSide==='BUY'?'primary':'default'" @click.stop="filterSide='BUY'">买</Button>
            <Button size="small" :type="filterSide==='SELL'?'primary':'default'" @click.stop="filterSide='SELL'">卖</Button>
            <span>状态：</span>
            <Button size="small" :type="filterStatus==='ALL'?'primary':'default'" @click.stop="filterStatus='ALL'">全部</Button>
            <Button size="small" :type="filterStatus==='OPEN'?'primary':'default'" @click.stop="filterStatus='OPEN'">在途</Button>
            <Button size="small" :type="filterStatus==='FILLED'?'primary':'default'" @click.stop="filterStatus='FILLED'">成交</Button>
            <Button size="small" :type="filterStatus==='CANCELED'?'primary':'default'" @click.stop="filterStatus='CANCELED'">撤单</Button>
            <span>刷新：</span>
            <Button size="small" :type="autoRefresh?'primary':'default'" @click.stop="autoRefresh=!autoRefresh">自动</Button>
            <Button size="small" @click.stop="loadAll(true)">手动刷新</Button>
            <span>展开：</span>
            <Button size="small" @click.stop="expandAll('a', true)">活跃全开</Button>
            <Button size="small" @click.stop="expandAll('a', false)">活跃全关</Button>
            <Button size="small" @click.stop="expandAll('h', true)">历史全开</Button>
            <Button size="small" @click.stop="expandAll('h', false)">历史全关</Button>
            <Button size="small" @click.stop="expandAll('all', true)">全部全开</Button>
            <Button size="small" @click.stop="expandAll('all', false)">全部全关</Button>
          </div>
          <CellGroup v-show="ordersExpanded" inset>
            <Cell title="全部订单" clickable @click="subAllExpanded=!subAllExpanded">
              <template #value><span style="cursor:pointer;">{{ subAllExpanded?'收起':'展开' }}</span></template>
            </Cell>
            <template v-if="subAllExpanded" v-for="(o,idx) in allFiltered" :key="orderKey(o, idx, 'all')">
              <Cell clickable @click="toggleAllK(orderKey(o, idx, 'all'))" :title="o.symbol || o.id || ('#'+idx)">
                <template #label>
                  <div>
                    <span>
                      <Tag :type="sideTypeOf(sideOf(o))" size="small">{{ sideOf(o) }}</Tag>
                      <span style="margin:0 4px;">/</span>
                      {{ priceDisplay(o) }}
                    </span>
                    <Tag :type="statusTypeOf(o.status)" :title="statusZh(o.status)" size="small" style="margin-left:6px;">
                      {{ (o.status || '').toString() }}
                    </Tag>
                    <Tag v-if="isMarket(o)" type="primary" size="small" style="margin-left:6px;">市价</Tag>
                    <div class="muted" style="font-size:12px;margin-top:2px;">{{ formatBjTime(pickOrderTime(o)) }}</div>
                    <div class="muted" style="font-size:12px;margin-top:2px;">
                      <span v-if="getExecutedQty(o)!=null">成交量：{{ fmtNum(getExecutedQty(o)) }}</span>
                      <span v-if="getCumQuote(o)!=null" style="margin-left:8px;">成交额：{{ fmtNum(getCumQuote(o)) }}</span>
                      <span style="margin-left:8px;">成交价：{{ priceDisplay(o) }}</span>
                    </div>
                  </div>
                </template>
                <template #value>
                  <span v-if="o?.orderId" @click.stop="copy(o.orderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                  <span v-else-if="o?.clientOrderId" @click.stop="copy(o.clientOrderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                </template>
              </Cell>
              <div v-if="expandAllMap[orderKey(o, idx, 'all')]" class="card" style="margin:6px 12px;">
                <JsonView :data="o" />
              </div>
            </template>
            <Cell title="活跃订单" clickable @click="subAExpanded=!subAExpanded">
              <template #value><span style="cursor:pointer;">{{ subAExpanded?'收起':'展开' }}</span></template>
            </Cell>
            <template v-if="subAExpanded" v-for="(o,idx) in activeFiltered" :key="orderKey(o, idx, 'a')">
              <Cell clickable @click="toggleA(orderKey(o, idx, 'a'))" :title="o.symbol || o.id || ('#'+idx)">
                <template #label>
                  <div>
                    <span>
                      <Tag :type="sideTypeOf(sideOf(o))" size="small">{{ sideOf(o) }}</Tag>
                      <span style="margin:0 4px;">/</span>
                      {{ priceDisplay(o) }}
                    </span>
                    <Tag :type="statusTypeOf(o.status)" :title="statusZh(o.status)" size="small" style="margin-left:6px;">
                      {{ (o.status || '').toString() }}
                    </Tag>
                    <Tag v-if="isMarket(o)" type="primary" size="small" style="margin-left:6px;">市价</Tag>
                    <div class="muted" style="font-size:12px;margin-top:2px;">{{ formatBjTime(pickOrderTime(o)) }}</div>
                    <div class="muted" style="font-size:12px;margin-top:2px;">
                      <span v-if="getExecutedQty(o)!=null">成交量：{{ fmtNum(getExecutedQty(o)) }}</span>
                      <span v-if="getCumQuote(o)!=null" style="margin-left:8px;">成交额：{{ fmtNum(getCumQuote(o)) }}</span>
                      <span style="margin-left:8px;">成交价：{{ priceDisplay(o) }}</span>
                    </div>
                  </div>
                </template>
                <template #value>
                  <span v-if="o?.orderId" @click.stop="copy(o.orderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                  <span v-else-if="o?.clientOrderId" @click.stop="copy(o.clientOrderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                </template>
              </Cell>
              <div v-if="expandA[orderKey(o, idx, 'a')]" class="card" style="margin:6px 12px;">
                <JsonView :data="o" />
              </div>
            </template>
            <Cell title="历史订单" clickable @click="subHExpanded=!subHExpanded">
              <template #value><span style="cursor:pointer;">{{ subHExpanded?'收起':'展开' }}</span></template>
            </Cell>
            <template v-if="subHExpanded" v-for="(o,idx) in historyFiltered" :key="orderKey(o, idx, 'h')">
              <Cell clickable @click="toggleH(orderKey(o, idx, 'h'))" :title="o.symbol || o.id || ('#'+idx)">
                <template #label>
                  <div>
                    <span>
                      <Tag :type="sideTypeOf(sideOf(o))" size="small">{{ sideOf(o) }}</Tag>
                      <span style="margin:0 4px;">/</span>
                      {{ priceDisplay(o) }}
                    </span>
                    <Tag :type="statusTypeOf(o.status)" :title="statusZh(o.status)" size="small" style="margin-left:6px;">
                      {{ (o.status || '').toString() }}
                    </Tag>
                    <Tag v-if="isMarket(o)" type="primary" size="small" style="margin-left:6px;">市价</Tag>
                    <div class="muted" style="font-size:12px;margin-top:2px;">{{ formatBjTime(pickOrderTime(o)) }}</div>
                    <div class="muted" style="font-size:12px;margin-top:2px;">
                      <span v-if="getExecutedQty(o)!=null">成交量：{{ fmtNum(getExecutedQty(o)) }}</span>
                      <span v-if="getCumQuote(o)!=null" style="margin-left:8px;">成交额：{{ fmtNum(getCumQuote(o)) }}</span>
                      <span style="margin-left:8px;">成交价：{{ priceDisplay(o) }}</span>
                    </div>
                  </div>
                </template>
                <template #value>
                  <span v-if="o?.orderId" @click.stop="copy(o.orderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                  <span v-else-if="o?.clientOrderId" @click.stop="copy(o.clientOrderId)" style="cursor:pointer;color:#409eff;">复制ID</span>
                </template>
              </Cell>
              <div v-if="expandH[orderKey(o, idx, 'h')]" class="card" style="margin:6px 12px;">
                <JsonView :data="o" />
              </div>
            </template>
            <Cell title="失败订单" clickable @click="subFExpanded=!subFExpanded">
              <template #value><span style="cursor:pointer;">{{ subFExpanded?'收起':'展开' }}</span></template>
            </Cell>
            <template v-if="subFExpanded" v-for="(f,idx) in failedSorted" :key="'f-'+idx">
              <Cell :title="(f?.params?.symbol || '—') + ' #' + idx" :label="(f?.msg || '') + ' / ' + (f?.code ?? '')">
                <template #value>
                  <Tag type="danger" size="small" :title="'错误 ' + (f?.code ?? '') + ': ' + (f?.msg || '')">failed</Tag>
                </template>
              </Cell>
              <div class="card" style="margin:6px 12px;">
                <div class="muted" style="font-size:12px;margin-bottom:6px;">{{ formatBjTime(f?.time || f?.t || f?.ts || f?.T || f?.E) }}</div>
                <JsonView :data="f" />
              </div>
            </template>
          </CellGroup>
        </div>
      </div>
    </div>
  </div>
  
</template>

<style>
.detail { display:block; }
.err { color:#d93025; }
</style>
