<script setup>
import Sparkline from './Sparkline.vue'

defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  suffix: { type: String, default: '' },
  icon: { type: [Object, Function], required: true },
  accent: { type: String, default: 'blue' },
  delta: { type: String, default: '' },
  deltaTone: { type: String, default: 'good' },
  compare: { type: String, default: '' },
  note: { type: String, default: '' },
  points: { type: Array, default: () => [] },
  lineColor: { type: String, default: '#2f6bff' },
})
</script>

<template>
  <article class="kpi-card pf-card" :class="`kpi-card--${accent}`">
    <div class="kpi-card__top">
      <span class="kpi-card__icon">
        <component :is="icon" />
      </span>
      <span class="kpi-card__label">{{ label }}</span>
    </div>

    <div class="kpi-card__value-row">
      <span class="kpi-card__value">{{ value }}</span>
      <span v-if="suffix" class="kpi-card__suffix">{{ suffix }}</span>
    </div>

    <div class="kpi-card__bottom">
      <div class="kpi-card__meta">
        <div class="kpi-card__delta-line">
          <span class="kpi-card__delta" :class="`is-${deltaTone}`">{{ delta }}</span>
          <span class="kpi-card__compare">{{ compare }}</span>
        </div>
        <p class="kpi-card__note">{{ note }}</p>
      </div>
      <Sparkline :points="points" :color="lineColor" />
    </div>
  </article>
</template>

<style scoped>
.kpi-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 18px 20px 17px;
  overflow: hidden;
  transition:
    transform 0.22s ease,
    box-shadow 0.22s ease,
    border-color 0.22s ease;
}

.kpi-card::before {
  content: '';
  position: absolute;
  top: -38px;
  right: -34px;
  width: 128px;
  height: 128px;
  border-radius: 50%;
  background: var(--kpi-glow);
  opacity: 0.7;
  pointer-events: none;
}

.kpi-card:hover {
  transform: translateY(-2px);
  border-color: #d9e2f2;
  box-shadow: var(--pf-shadow-hover);
}

.kpi-card--blue {
  --kpi-color: #2f6bff;
  --kpi-soft: #edf2ff;
  --kpi-glow: radial-gradient(circle, rgba(47, 107, 255, 0.1) 0%, transparent 70%);
}

.kpi-card--green {
  --kpi-color: #0f9964;
  --kpi-soft: #e7f8f0;
  --kpi-glow: radial-gradient(circle, rgba(18, 165, 107, 0.1) 0%, transparent 70%);
}

.kpi-card--amber {
  --kpi-color: #d97f00;
  --kpi-soft: #fff4e2;
  --kpi-glow: radial-gradient(circle, rgba(229, 138, 0, 0.1) 0%, transparent 70%);
}

.kpi-card--rose {
  --kpi-color: #dd444b;
  --kpi-soft: #feefef;
  --kpi-glow: radial-gradient(circle, rgba(229, 72, 77, 0.1) 0%, transparent 70%);
}

.kpi-card__top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
}

.kpi-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--kpi-soft);
  color: var(--kpi-color);
}

.kpi-card__icon :deep(svg) {
  width: 18px;
  height: 18px;
}

.kpi-card__label {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pf-ink-2);
}

.kpi-card__value-row {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin-top: 10px;
  line-height: 1.1;
}

.kpi-card__value {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.035em;
  color: var(--pf-ink);
}

.kpi-card__suffix {
  font-size: 14px;
  font-weight: 600;
  color: var(--pf-muted);
}

.kpi-card__bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
}

.kpi-card__meta {
  min-width: 0;
}

.kpi-card__delta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  line-height: 1.4;
}

.kpi-card__delta {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.kpi-card__delta.is-good {
  color: #0b8a5a;
  background: #e7f8f0;
}

.kpi-card__delta.is-bad {
  color: #d6383e;
  background: #feefef;
}

.kpi-card__delta.is-neutral {
  color: #5b667c;
  background: #f1f4f9;
}

.kpi-card__compare {
  font-size: 12px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.kpi-card__note {
  margin-top: 5px;
  font-size: 12px;
  color: var(--pf-muted);
  line-height: 1.45;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 1440px) {
  .kpi-card {
    padding: 16px 17px 15px;
  }

  .kpi-card__value {
    font-size: 31px;
  }

  .kpi-card__bottom :deep(.sparkline) {
    width: 76px;
  }
}

@media (max-width: 1280px) {
  .kpi-card__bottom :deep(.sparkline) {
    width: 92px;
  }
}

@media (max-width: 560px) {
  .kpi-card__note {
    white-space: normal;
  }
}
</style>
