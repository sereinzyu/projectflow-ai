<script setup>
defineProps({
  meta: { type: Object, default: () => ({ label: '—', color: '#5b667c', bg: '#f0f3f8' }) },
  dot: { type: Boolean, default: true },
})
</script>

<template>
  <span class="pf-tag" :style="{ color: meta.color, background: meta.bg }">
    <i v-if="dot" :style="{ background: meta.color }"></i>
    {{ meta.label }}
  </span>
</template>
