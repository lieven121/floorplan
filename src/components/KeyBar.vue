<script setup lang="ts">
/**
 * The bar above the phone's keyboard while you type a number. The iPhone's
 * number keypad has no Enter and no minus key, so they are here. It also keeps
 * the forms clear of the keyboard (`--kb`, see styles.css). With a laser meter
 * connected it also shows what is measured, on a computer too.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { measureAgain, meter, reconnectMeter } from '../composables/useMeter';
import { activeField, moveField } from '../composables/useNumberKeys';
import { formatLength } from '../units';

const touch = matchMedia('(pointer: coarse)');
const open = ref(false);
/** Where the keyboard starts, from the top of the page. */
const bottom = ref(0);
let closing = 0;

/** A dialog has its own buttons: there only ± is of use. */
const showKeys = computed(() => open.value && (!activeField.value?.el.form || activeField.value.negative));
/** Something to say after the last field: it stays a moment, to be able to measure again. */
const recent = ref(false);
let forget = 0;
const showMeter = computed(() => meter.status !== 'off' && (!!activeField.value || recent.value));

const lengthText = (mm: number) => {
  const unit = activeField.value?.unit ?? 'm';
  return `${formatLength(mm, unit)} ${unit}`;
};
const meterText = computed(() => {
  const f = activeField.value;
  if (meter.status === 'connecting') return 'Connecting to the meter…';
  if (meter.status === 'lost') return 'The meter is disconnected';
  if (meter.notice) return meter.notice;
  const last = meter.last ? `${meter.last.name} = ${lengthText(meter.last.mm)}` : '';
  if (!f || meter.last?.field === f) return last;
  const next = f.unit ? `Measure ${f.name}` : 'Not a length';
  return last ? `${last} · ${next}` : next;
});

watch(
  () => [meter.last, meter.notice, meter.live, meter.status],
  () => {
    recent.value = !!meter.last || !!meter.notice || meter.live !== null || meter.status === 'lost';
    clearTimeout(forget);
    forget = window.setTimeout(() => (recent.value = false), 12_000);
  },
);

function measure() {
  const vv = window.visualViewport;
  const h = vv?.height ?? innerHeight;
  bottom.value = (vv?.offsetTop ?? 0) + h;
  const kb = open.value ? Math.max(0, Math.round(innerHeight - h)) : 0;
  const root = document.documentElement;
  root.style.setProperty('--kb', `${kb}px`);
  root.classList.toggle('keybar-open', showKeys.value || showMeter.value);
  root.style.setProperty('--bar', `${(showKeys.value ? 52 : 0) + (showMeter.value ? 52 : 0)}px`);
  root.classList.toggle('kb-open', kb > 120);
}

function show() {
  // The form just got smaller: keep the field in sight.
  requestAnimationFrame(() => activeField.value?.el.scrollIntoView({ block: 'center' }));
}
function onResize() {
  measure();
  if (open.value) show();
}

watch(activeField, (f) => {
  clearTimeout(closing);
  if (f && touch.matches) {
    const first = !open.value;
    open.value = true;
    measure();
    if (first) show();
  } else if (open.value) {
    // Not at once: a tap on a button must not find the form moved from under it.
    closing = window.setTimeout(() => {
      open.value = false;
      measure();
    }, 250);
  }
});

watch([showKeys, showMeter], measure);

onMounted(() => {
  window.visualViewport?.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('scroll', measure);
});
onBeforeUnmount(() => {
  clearTimeout(closing);
  clearTimeout(forget);
  window.visualViewport?.removeEventListener('resize', onResize);
  window.visualViewport?.removeEventListener('scroll', measure);
});
</script>

<template>
  <!-- Pressing a button here must not take the focus (and the keyboard) away from the field. -->
  <div
    v-if="showKeys || showMeter"
    class="key-bar"
    :style="{ top: `${bottom}px` }"
    @pointerdown.prevent
    @mousedown.prevent
  >
    <div v-if="showMeter" class="key-row" role="toolbar" aria-label="Laser meter">
      <!-- Large: you read it at arm's length. Not a status, or a screen reader would read out every value. -->
      <span v-if="meter.live !== null" class="meter-text live">
        <small v-if="activeField?.unit">{{ activeField.name }}</small>
        <span class="meter-live">{{ lengthText(meter.live) }}</span>
      </span>
      <span v-else class="meter-text" :class="{ bad: !!meter.notice || meter.status === 'lost' }" role="status">{{ meterText }}</span>
      <button v-if="meter.status === 'lost'" class="btn" @click="reconnectMeter">Reconnect</button>
      <template v-else>
        <button v-if="meter.last" class="btn" :aria-label="`Measure ${meter.last.name} again`" @click="measureAgain">↺ Again</button>
        <button v-if="open && activeField?.unit" class="btn" aria-label="Type it" title="Type it" @click="activeField.type()">⌨</button>
      </template>
    </div>
    <div v-if="showKeys" class="key-row" role="toolbar" aria-label="Number keys">
      <template v-if="!activeField?.el.form">
        <button class="btn" @click="moveField(-1)">‹ Previous</button>
        <button class="btn" @click="moveField(1)">Next ›</button>
      </template>
      <button v-if="activeField?.negative" class="btn" aria-label="Plus or minus" @click="activeField?.flipSign()">±</button>
      <span class="spacer"></span>
      <button v-if="!activeField?.el.form" class="btn primary" @click="activeField?.el.blur()">Done</button>
    </div>
  </div>
</template>
