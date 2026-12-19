<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  suffix: { type: String, default: '' },
  note: { type: String, default: '' },
  icon: { type: [Object, Function], required: true },
  tone: { type: String, default: 'blue' },
})
</script>

<template>
  <article class="stat-card pf-card" :class="`tone-${tone}`">
    <div class="stat-card__top">
      <span class="stat-card__label">{{ label }}</span>
      <span class="stat-card__icon">
        <component :is="icon" />
      </span>
    </div>
    <div class="stat-card__value">
      <strong>{{ value }}</strong>
      <span v-if="suffix">{{ suffix }}</span>
    </div>
    <p v-if="note" class="stat-card__note">{{ note }}</p>
  </article>
</template>
