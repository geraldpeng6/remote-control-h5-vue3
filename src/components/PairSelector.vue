<script setup>
import { ref, watch, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useSymbolsStore } from '@/store/symbols'

const props = defineProps({
  exchange: { type: String, default: 'binance' },
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'change-base-quote'])

const store = useSymbolsStore()
const keyword = ref('')
const list = ref([])
const open = ref(false)
const wrapEl = ref(null)
const inputEl = ref(null)
const dropdownEl = ref(null)
const pos = ref({ top: 0, left: 0, width: 0 })

const filtered = computed(() => {
  const k = keyword.value.trim().toUpperCase()
  const src = (!k ? list.value : list.value.filter((i) =>
    (i.symbol || '').toUpperCase().includes(k) ||
    (i.base || '').toUpperCase().includes(k) ||
    (i.quote || '').toUpperCase().includes(k)
  ))
  return src.slice(0, 200)
})

async function load(force = false){
  list.value = await store.getSymbols(props.exchange, force)
}

watch(() => props.exchange, () => load(true), { immediate: true })

function updatePos(){
  const el = inputEl.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  pos.value = { top: rect.bottom + window.scrollY, left: rect.left + window.scrollX, width: rect.width }
}

function onSelect(symbol){
  emit('update:modelValue', symbol)
  const item = list.value.find(i => i.symbol === symbol)
  if (item) emit('change-base-quote', { base: item.base, quote: item.quote })
  open.value = false
}

async function onFocus(){
  open.value = true
  await nextTick()
  updatePos()
}
function onBlur(){
  setTimeout(() => { open.value = false }, 150)
}

function onResize(){ if (open.value) updatePos() }
function onScroll(){ if (open.value) updatePos() }
function onClickOutside(e){
  if (!wrapEl.value) return
  if (!wrapEl.value.contains(e.target)) open.value = false
}

onMounted(() => {
  document.addEventListener('click', onClickOutside)
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', onScroll, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onClickOutside)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('scroll', onScroll, true)
})
</script>

<template>
  <div class="pair-selector" ref="wrapEl">
    <div class="head">
      <input ref="inputEl" v-model="keyword" :placeholder="props.placeholder || `选择交易对（来自 ${props.exchange}）`" @focus="onFocus" @blur="onBlur" />
    </div>
    <teleport to="body">
      <div v-show="open" class="dropdown" :style="{ top: pos.top + 'px', left: pos.left + 'px', width: pos.width + 'px' }" ref="dropdownEl">
        <div class="body">
          <div v-if="store.loading">正在加载交易对…</div>
          <div v-else-if="filtered.length===0">暂无数据</div>
          <ul v-else class="list">
            <li v-for="it in filtered" :key="it.symbol" @click="onSelect(it.symbol)">
              <span class="sym">{{ it.symbol }}</span>
              <span class="pair">{{ it.base }} / {{ it.quote }}</span>
            </li>
          </ul>
        </div>
      </div>
    </teleport>
  </div>
  
</template>

<style>
.pair-selector { position: relative; }
.pair-selector .head input { width:100%; padding:6px 8px; border:1px solid #d9d9d9; border-radius:4px; }
.dropdown { position:absolute; z-index: 9999; }
.dropdown .body { background:#fff; border:1px solid #eee; border-radius:6px; padding:8px; max-height:260px; overflow:auto; box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
.list { list-style:none; padding:0; margin:0; }
.list li { display:flex; justify-content:space-between; padding:6px 8px; border-bottom:1px dashed #f0f0f0; cursor:pointer; }
.list li:hover { background:#fafafa; }
.sym { font-weight:600; }
.pair { color:#909399; }
</style>


