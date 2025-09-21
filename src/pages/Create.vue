<script setup>
import { NavBar } from 'vant'
import BotCreate from '@/components/BotCreate.vue'
</script>

<template>
  <div>
    <NavBar left-arrow @click-left="$router.replace({ name: 'home' })" title="创建机器人" />
    <BotCreate />
  </div>
</template>

<style>
</style>
