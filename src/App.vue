<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import AppLayout from '@/layouts/AppLayout.vue'

const route = useRoute()
// 登录页等独立页面不套用后台布局
const standalone = computed(() => Boolean(route.meta.standalone))
</script>

<template>
  <el-config-provider :locale="zhCn">
    <router-view v-if="standalone" />
    <AppLayout v-else />
  </el-config-provider>
</template>
