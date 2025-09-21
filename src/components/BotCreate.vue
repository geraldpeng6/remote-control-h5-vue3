<script setup>
import { reactive, ref, onMounted } from 'vue'
import { useBotsStore } from '@/store/bots'
import { listPresets, savePreset, deletePreset } from '@/api/configs'
import PairSelector from '@/components/PairSelector.vue'
import * as yup from 'yup'
import { useI18n } from 'vue-i18n'
import { Form, Field, CellGroup, Button, Switch, Icon, showToast } from 'vant'

// 表单数据（简化示例，包含关键字段）
const form = reactive({
  version: 0,
  retry: 2,
  type: 'chloe',
  tag: 'h5-bot',
  name: '',
  market: { symbol: '', base: '', quote: '', precision: 0.0001 },
  exchange: { type: 'binance', product: 'spot', post_only: false, force_market: false, key: '', secret: '' },
  bot: { type: 'dingtalk', key: '' },
  strategy: {
    mode: 'grid',
    side: null,
    inherit: false,
    position: 20,
    grids: [
      {
        bound: { min: 0, max: 10 },
        amount: { open: { min: 20, max: 20 }, close: 0 },
        margin: { open: 0.001, close: 0.001 },
        position: 20,
        count: 1
      }
    ]
  }
})

// 简要校验规则（可按需扩展）
const { t } = useI18n()
const schema = yup.object({
  name: yup.string().required('机器人名称为必填'),
  type: yup.string().required('机器人类型为必填'),
  market: yup.object({
    symbol: yup.string().required('交易对为必填'),
    base: yup.string().required('base 为必填'),
    quote: yup.string().required('quote 为必填')
  }),
  exchange: yup.object({ key: yup.string().required('交易所 key 为必填'), secret: yup.string().required('交易所 secret 为必填') }),
  strategy: yup.object({
    mode: yup.string().oneOf(['grid']).required('策略类型为必填'),
    position: yup.number().typeError('策略总仓位需为数字').required('策略总仓位为必填'),
    side: yup.mixed().oneOf([null, 'long', 'short']).nullable(),
    inherit: yup.boolean(),
    grids: yup.array().of(
      yup.object({
        bound: yup.object({
          min: yup.number().typeError('bound.min 需为数字').required('bound.min 必填'),
          max: yup.number().typeError('bound.max 需为数字').required('bound.max 必填')
        }).required(),
        amount: yup.object({
          open: yup.object({
            min: yup.number().typeError('amount.open.min 需为数字').required('amount.open.min 必填'),
            max: yup.number().typeError('amount.open.max 需为数字').required('amount.open.max 必填')
          }).required(),
          close: yup.number().typeError('amount.close 需为数字').required('amount.close 必填')
        }).required(),
        margin: yup.object({
          open: yup.number().typeError('margin.open 需为数字').required('margin.open 必填'),
          close: yup.number().typeError('margin.close 需为数字').required('margin.close 必填')
        }).required(),
        position: yup.number().typeError('grid.position 需为数字').required('grid.position 必填'),
        count: yup.number().typeError('grid.count 需为数字').required('grid.count 必填')
      })
    ).min(1, '至少添加一个网格')
  })
})

const errors = ref([])
const showKey = ref(false)
const showSecret = ref(false)
const submitting = ref(false)
const bots = useBotsStore()
// 系统预设（不可删除）+ 用户预设（可删除）
const systemPresets = [
  { name: 'chloe', label: 'Chloe（网格）', content: {
      version: 0,
      retry: 0,
      type: 'chloe',
      tag: 'h5-bot',
      market: { symbol: 'DOGE-USDT', base: 'DOGE', quote: 'USDT', precision: 0.0001, post_only: false },
      exchange: { type: 'binance', product: 'usdm', post_only: false, force_market: true, key: 'env:BINANCE_KEY', secret: 'env:BINANCE_SECRET' },
      strategy: {
        mode: 'grid', side: null, inherit: false, position: 20,
        grids: [ { bound:{ min:0, max:10 }, amount:{ open:{ min:20, max:20 }, close:0 }, margin:{ open:0.001, close:0.001 }, position:20, count:1 } ]
      },
      database: { type: 'redis', host: 'redis', port: 6379, db: '0' }
    }
  },
  { name: 'illya', label: 'Illya（单向）', content: {
      version: 0,
      retry: 0,
      type: 'illya',
      tag: 'h5-bot',
      market: { symbol: 'DOGE-USDT', base: 'DOGE', quote: 'USDT', precision: 0.0001, post_only: false },
      exchange: { type: 'binance', product: 'spot', post_only: false, force_market: false, key: 'env:BINANCE_KEY', secret: 'env:BINANCE_SECRET' },
      database: { type: 'redis', host: 'redis', port: 6379, db: '0' }
    }
  }
]
const userPresets = ref([])
async function loadUserPresets(){
  try { const res = await listPresets(); userPresets.value = (res?.data||[]).filter((x)=>!x.system) } catch(e) { userPresets.value = [] }
}

async function submit(){
  errors.value = []
  try {
    await schema.validate(form, { abortEarly: false })
  } catch (e) {
    errors.value = ((e && e.inner) || []).map((x) => x.message)
    showToast('请修正表单错误')
    return
  }
  // 名称唯一性：与现有机器人重名则自动加后缀 (1),(2)... 并提示
  const oldName = (form.name || '').trim()
  if (oldName) {
    try {
      await bots.fetchList(true)
      const names = new Set((bots.list || []).map((b) => ((b?.conf_api?.name||'')+'').trim().toLowerCase()).filter(Boolean))
      let next = oldName
      let idx = 1
      while (names.has(next.toLowerCase())) { next = `${oldName}(${idx++})` }
      if (next !== oldName) { form.name = next; showToast(`名称已存在，已更名为 ${next}`) }
    } catch(_){}
  }
  submitting.value = true
  try {
    const payload = { conf_api: JSON.parse(JSON.stringify(form)), conf_trader: JSON.parse(JSON.stringify(form)) }
    await bots.create(payload)
    showToast(t('common.createSuccess'))
    // 简单复位部分字段
    form.tag = 'h5-bot'
  } finally { submitting.value = false }
}

function applyPreset(key){
  // 优先用户预设
  const up = (userPresets.value||[]).find((p)=>p.name===key)
  const sp = systemPresets.find((p)=>p.name===key)
  const picked = up || sp
  if (!picked) return
  // 将预设内容“展开”到表单；保留用户已填但未在预设中的字段
  const c = picked.content || {}
  Object.assign(form, { type: c.type || form.type, retry: (c.retry !== undefined ? c.retry : form.retry), tag: c.tag || form.tag })
  if (c.market) { form.market = Object.assign({}, form.market, c.market) }
  if (c.exchange) { form.exchange = Object.assign({}, form.exchange, c.exchange) }
  if (c.bot) { form.bot = Object.assign({}, form.bot, c.bot) }
}

async function onSavePreset(){
  const name = window.prompt('保存为预设名称：')
  if (!name) return
  try {
    await savePreset(name, JSON.parse(JSON.stringify(form)))
    showToast('已保存为预设')
    await loadUserPresets()
  } catch(e) { showToast('保存失败') }
}

async function onDeletePreset(){
  const name = window.prompt('删除预设名称（仅用户自定义）：')
  if (!name) return
  try { await deletePreset(name); showToast('已删除'); await loadUserPresets() } catch(e) { showToast('删除失败') }
}

function onPairChange({ base, quote }){
  form.market.base = base
  form.market.quote = quote
}

function addGrid(){
  form.strategy.grids.push({
    bound: { min: 0, max: 0 },
    amount: { open: { min: 0, max: 0 }, close: 0 },
    margin: { open: 0, close: 0 },
    position: 0,
    count: 1
  })
}
function removeGrid(idx){
  if (form.strategy.grids.length <= 1) return
  form.strategy.grids.splice(idx, 1)
}
onMounted(loadUserPresets)
</script>

<template>
  <div class="bot-create card">
    <div class="section-title">{{ t('form.market') }}</div>
    <CellGroup inset>
      <Field label="名称 *">
        <template #input>
          <input v-model="form.name" class="van-field__control" placeholder="给机器人起个名字" />
        </template>
      </Field>
      <Field label="预设">
        <template #input>
          <select class="van-field__control" @change="applyPreset($event.target.value)" style="border:none; outline:none; background:transparent;">
            <option value="">请选择</option>
            <optgroup label="系统预设">
              <option v-for="p in systemPresets" :key="p.name" :value="p.name">{{ p.label }}</option>
            </optgroup>
            <optgroup label="我的预设">
              <option v-for="p in userPresets" :key="p.name" :value="p.name">{{ p.name }}</option>
            </optgroup>
          </select>
        </template>
      </Field>
      <div style="display:flex; gap:8px; justify-content:center; margin-bottom:6px;">
        <Button size="small" type="primary" @click="onSavePreset">保存为预设</Button>
        <Button size="small" type="danger" @click="onDeletePreset">删除预设</Button>
      </div>
      <Field :label="t('form.exchange') + ' *'">
        <template #input>
          <select v-model="form.exchange.type" class="van-field__control" style="border:none; outline:none; background:transparent;">
            <option value="binance">binance</option>
            <option value="okx">okx</option>
            <option value="bybit">bybit</option>
          </select>
        </template>
      </Field>
      <Field :label="t('form.pair')">
        <template #input>
          <pair-selector v-model="form.market.symbol" :exchange="form.exchange.type" @change-base-quote="onPairChange" />
        </template>
      </Field>
      <Field :label="t('form.base') + ' *'"><template #input><input v-model="form.market.base" class="van-field__control" :placeholder="t('form.base')" /></template></Field>
      <Field :label="t('form.quote') + ' *'"><template #input><input v-model="form.market.quote" class="van-field__control" :placeholder="t('form.quote')" /></template></Field>
      <Field label="Precision"><template #input><input v-model.number="form.market.precision" type="number" step="0.0001" class="van-field__control" placeholder="0.0001" /></template></Field>
      <Field label="Product">
        <template #input>
          <select v-model="form.exchange.product" class="van-field__control" style="border:none; outline:none; background:transparent;">
            <option value="spot">spot</option>
            <option value="usdm">usdm</option>
          </select>
        </template>
      </Field>
      <Field label="Post Only"><template #input><Switch v-model="form.exchange.post_only" /></template></Field>
      <Field label="Force Market"><template #input><Switch v-model="form.exchange.force_market" /></template></Field>
    </CellGroup>

    <div class="section-title" style="margin-top:14px;">{{ t('form.exchange') }}</div>
    <CellGroup inset>
      <Field :label="t('form.apiKey') + ' *'">
        <template #input>
          <div style="display:flex; align-items:center; gap:8px;">
            <input :type="showKey?'text':'password'" v-model="form.exchange.key" class="van-field__control" :placeholder="t('form.apiKey')" />
            <Icon :name="showKey?'eye':'closed-eye'" @click="showKey=!showKey" />
          </div>
        </template>
      </Field>
      <Field :label="t('form.apiSecret') + ' *'">
        <template #input>
          <div style="display:flex; align-items:center; gap:8px;">
            <input :type="showSecret?'text':'password'" v-model="form.exchange.secret" class="van-field__control" :placeholder="t('form.apiSecret')" />
            <Icon :name="showSecret?'eye':'closed-eye'" @click="showSecret=!showSecret" />
          </div>
        </template>
      </Field>
    </CellGroup>

    <div class="section-title" style="margin-top:14px;">策略网格</div>
    <CellGroup inset>
      <div style="display:flex; gap:8px; margin-bottom:8px;">
        <Button size="small" type="primary" @click="addGrid">新增网格</Button>
      </div>
      <div v-for="(g,idx) in form.strategy.grids" :key="idx" class="card" style="margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <div style="font-weight:600;">网格 #{{ idx+1 }}</div>
          <Button size="mini" type="danger" @click="removeGrid(idx)" :disabled="form.strategy.grids.length<=1">删除</Button>
        </div>
        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:8px;">
          <Field label="bound.min"><template #input><input v-model.number="g.bound.min" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="bound.max"><template #input><input v-model.number="g.bound.max" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="amount.open.min"><template #input><input v-model.number="g.amount.open.min" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="amount.open.max"><template #input><input v-model.number="g.amount.open.max" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="amount.close"><template #input><input v-model.number="g.amount.close" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="margin.open"><template #input><input v-model.number="g.margin.open" type="number" step="0.0001" class="van-field__control" placeholder="0.001" /></template></Field>
          <Field label="margin.close"><template #input><input v-model.number="g.margin.close" type="number" step="0.0001" class="van-field__control" placeholder="0.001" /></template></Field>
          <Field label="grid.position"><template #input><input v-model.number="g.position" type="number" class="van-field__control" placeholder="0" /></template></Field>
          <Field label="grid.count"><template #input><input v-model.number="g.count" type="number" class="van-field__control" placeholder="1" /></template></Field>
        </div>
      </div>
    </CellGroup>

    <div v-if="errors.length" class="err-box" style="margin-top:12px;">
      <div style="font-weight:600; margin-bottom:4px;">请修正以下问题：</div>
      <ul style="margin:0; padding-left:18px;">
        <li v-for="(e,i) in errors" :key="i">{{ e }}</li>
      </ul>
    </div>

    <div style="display:flex; justify-content:center; gap:8px; margin-top:14px;">
      <Button type="primary" :loading="submitting" @click="submit">{{ t('form.submit') }}</Button>
    </div>
  </div>
</template>

<style>
.err-box { border:1px solid #fde2e2; background:#fff6f6; color:#d93025; padding:8px 10px; border-radius:6px; }
</style>


