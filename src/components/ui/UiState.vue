<script setup>
import { useI18n } from 'vue-i18n'
const props = defineProps({ type: { type: String, default: 'loading' }, text: { type: String, default: '' } })
const { t } = useI18n()
</script>

<template>
  <div class="ui-state">
    <div v-if="props.type==='loading'" class="loading">{{ props.text || t('common.loading') }}</div>
    <div v-else-if="props.type==='empty'" class="empty">{{ props.text || t('common.empty') }}</div>
    <div v-else class="error">{{ props.text || '加载失败' }}</div>
  </div>
</template>

<style>
.ui-state { text-align:center; color:#606266; padding:12px 0; font-size:13px; }
.ui-state .error { color:#e53935; }
</style>
