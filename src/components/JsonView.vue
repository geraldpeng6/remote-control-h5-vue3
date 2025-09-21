<script setup>
import { computed, ref } from 'vue'

// 递归 JSON 树组件（现代样式，默认深度展开，可单节点折叠）
const props = defineProps({ data: { type: [Object, Array, String, Number, Boolean, null], default: null }, depth: { type: Number, default: 0 } })
const isExpanded = ref(true)

const entries = computed(() => {
  const v = props.data
  if (v && typeof v === 'object' && !Array.isArray(v)) return Object.entries(v)
  if (Array.isArray(v)) return v.map((val, idx) => [idx, val])
  return []
})

function isLeaf(val){ return !(val && typeof val === 'object') }
</script>

<template>
  <div class="json-node" :style="{ paddingLeft: (props.depth*12)+'px' }">
    <template v-if="isLeaf(props.data)">
      <span class="leaf">{{ String(props.data) }}</span>
    </template>
    <template v-else>
      <div class="branch" @click="isExpanded=!isExpanded">
        <span class="caret">{{ isExpanded ? '▾' : '▸' }}</span>
        <span class="type">{{ Array.isArray(props.data) ? 'Array' : 'Object' }}</span>
        <span class="meta">{{ entries.length }}项</span>
      </div>
      <div v-show="isExpanded" class="children">
        <div v-for="[k,v] in entries" :key="String(k)" class="row">
          <span class="key">{{ k }}</span>
          <JsonView :data="v" :depth="props.depth+1" />
        </div>
      </div>
    </template>
  </div>
</template>

<style>
.json-node { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace; font-size:12px; line-height:1.6; }
.branch { color:#303133; cursor:pointer; user-select:none; }
.leaf { color:#409eff; }
.key { color:#606266; margin-right:6px; }
.type { color:#909399; margin-left:4px; }
.meta { color:#b1b3b8; margin-left:8px; }
.row { display:flex; align-items:flex-start; margin:2px 0; }
.caret { display:inline-block; width:1em; }
</style>


