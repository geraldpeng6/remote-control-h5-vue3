<script setup>
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useBotsStore } from '@/store/bots'
// import { useOrdersStore } from '@/store/orders'
import UiState from '@/components/ui/UiState.vue'
import { Button, Tag, PullRefresh, Icon, ActionSheet, Dialog, Toast } from 'vant'

// 列表页：拉取机器人列表，并展示基础信息
const bots = useBotsStore()
// const orders = useOrdersStore()
const { list, loading } = storeToRefs(bots)
const showMenu = ref(false)
const menuTarget = ref<any>(null)
const actions = ref([
  { name: '启动', key: 'start' },
  { name: '暂停', key: 'pause' },
  { name: '停止', key: 'stop' },
  { name: '删除', key: 'delete', color: '#d93025' }
])

onMounted(async () => {
  await bots.fetchList(true)
})

function refreshAll(){
  bots.fetchList(true)
}

function refreshOne(id){
  bots.fetchOne(id, true).catch(() => {})
}

function statusText(s){
  if (s === 1) return '运行中'
  if (s === 2) return '暂停'
  if (s === 3) return '停止'
  return '未启动'
}

function statusType(s){
  if (s === 1) return 'success'
  if (s === 2) return 'warning'
  if (s === 3) return 'danger'
  return 'default'
}

function onRowContext(e: MouseEvent, b: any){
  e.preventDefault()
  menuTarget.value = b
  showMenu.value = true
}

let longPressTimer: any = null
function onTouchStart(b: any){
  clearTimeout(longPressTimer)
  longPressTimer = setTimeout(() => { menuTarget.value = b; showMenu.value = true }, 500)
}
function onTouchEnd(){ clearTimeout(longPressTimer) }

async function handleAction(act: any){
  const b = menuTarget.value
  if (!b) return
  const name = act?.key
  if (name === 'start' || name === 'pause' || name === 'stop'){
    const mapping: Record<string, number> = { start: 1, pause: 2, stop: 3 }
    const txt = name === 'start' ? '启动' : (name === 'pause' ? '暂停' : '停止')
    try{
      await Dialog.confirm({ title: '确认', message: `确认${txt}该机器人？` })
      await bots.setStatus(b.id, mapping[name])
      Toast.success(`${txt}成功`)
      await bots.fetchList(true)
    }catch(err){ /* cancelled */ }
  } else if (name === 'delete'){
    try{
      await Dialog.confirm({ title: '确认', message: '确认删除该机器人？此操作不可恢复' })
      await bots.remove(b.id)
      Toast.success('已删除')
      await bots.fetchList(true)
    }catch(err){ /* cancelled */ }
  }
}
</script>

<template>
  <div class="card">
    <div class="header-row">
      <div class="col name">名称</div>
      <div class="col status">状态</div>
      <div class="col orders">订单</div>
      <div class="col exch">交易所</div>
      <div class="col pair">交易对</div>
      <div class="col actions">操作</div>
    </div>
    <PullRefresh :loading="loading" @refresh="refreshAll">
      <UiState v-if="loading" type="loading" />
      <div v-else>
        <div v-if="list.length===0" class="muted" style="text-align:center;">
          暂无数据
          <div style="margin-top:8px;">
            <Button size="small" type="primary" @click="$router.push({ name:'create' })">去创建</Button>
          </div>
        </div>
        <ul v-else style="list-style:none;padding:0;margin:0;">
          <li v-for="b in list" :key="b.id" class="row" @click="$router.push({ name:'detail', params:{ id: b.id } })" @contextmenu="(e)=>onRowContext(e,b)" @touchstart="()=>onTouchStart(b)" @touchend="onTouchEnd">
            <div class="col name">{{ (b.conf_api && (b.conf_api.name || b.conf_api.tag)) || ('Bot #' + b.id) }}</div>
            <div class="col status"><Tag :type="statusType(b.status)">{{ statusText(b.status) }}</Tag></div>
            <div class="col orders">—</div>
            <div class="col exch">{{ (b.conf_trader?.exchange?.type) || '—' }}</div>
            <div class="col pair">{{ (b.conf_trader?.market?.symbol) || '—' }}</div>
            <div class="col actions">
              <Icon name="replay" size="18" style="margin-right:8px;" @click.stop="refreshOne(b.id)" />
              <Icon name="orders-o" size="18" @click.stop="$router.push({ name:'detail', params:{ id: b.id } })" />
            </div>
          </li>
        </ul>
        <ActionSheet v-model:show="showMenu" :actions="actions" cancel-text="取消" close-on-click-action @select="handleAction" />
      </div>
    </PullRefresh>
  </div>
  
</template>

<style>
.header-row{display:flex;padding:8px 8px;border-bottom:1px solid var(--border);font-weight:600;color:#666}
.row{display:flex;padding:12px 8px;border-bottom:1px solid var(--border);align-items:center;cursor:pointer}
.row .col,.header-row .col{flex:1;min-width:0;text-align:center}
.row .col.name,.header-row .col.name{text-align:left;flex:1.4}
.row .col.actions,.header-row .col.actions{flex:0 0 64px;display:flex;justify-content:center}
.fail-counter{color:#d93025;margin-left:4px}
</style>


