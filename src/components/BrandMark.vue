<script setup>
defineProps({
  size: { type: Number, default: 38 },
})
</script>

<template>
  <span
    class="brand-mark"
    :style="{ width: `${size}px`, height: `${size}px`, borderRadius: `${Math.round(size * 0.29)}px` }"
    aria-hidden="true"
  >
    <svg viewBox="0 0 24 24" fill="none">
      <path
        d="M5.2 7.2h8.3a4.1 4.1 0 0 1 0 8.2H9.3a3.4 3.4 0 0 0 0 6.8h2.6"
        stroke="#fff"
        stroke-width="2.4"
        stroke-linecap="round"
      />
      <circle cx="18.2" cy="7.2" r="2.15" fill="#8eeeff" />
    </svg>
  </span>
</template>

<style scoped>
.brand-mark {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(120% 120% at 12% 10%, rgba(134, 190, 255, 0.72) 0%, transparent 52%),
    linear-gradient(135deg, #4a86ff 0%, #2559e6 55%, #1a44c4 100%);
  box-shadow:
    0 6px 14px rgba(37, 89, 230, 0.34),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
  overflow: hidden;
}

.brand-mark::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(150deg, rgba(255, 255, 255, 0.2) 0%, transparent 42%);
  pointer-events: none;
}

.brand-mark svg {
  width: 78%;
  height: 78%;
}
</style>
