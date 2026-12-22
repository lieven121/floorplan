<script setup lang="ts">
/**
 * The bar above the phone's keyboard while you type a number. The iPhone's
 * number keypad has no Enter and no minus key, so they are here. It also keeps
 * the forms clear of the keyboard (`--kb`, see styles.css).
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { activeField, moveField } from '../composables/useNumberKeys';

const touch = matchMedia('(pointer: coarse)');
const open = ref(false);
/** Where the keyboard starts, from the top of the page. */
const bottom = ref(0);
let closing = 0;

function measure() {
  const vv = window.visualViewport;
  const h = vv?.height ?? innerHeight;
  bottom.value = (vv?.offsetTop ?? 0) + h;
  const kb = open.value ? Math.max(0, Math.round(innerHeight - h)) : 0;
  const root = document.documentElement;
  root.style.setProperty('--kb', `${kb}px`);
  root.classList.toggle('keybar-open', open.value);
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

onMounted(() => {
  window.visualViewport?.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('scroll', measure);
});
onBeforeUnmount(() => {
  clearTimeout(closing);
  window.visualViewport?.removeEventListener('resize', onResize);
  window.visualViewport?.removeEventListener('scroll', measure);
});
</script>

<template>
  <!-- A dialog has its own buttons: there only ± is of use. Pressing a button here must not take the focus (and the keyboard) away from the field. -->
  <div
    v-if="open && (!activeField?.el.form || activeField.negative)"
    class="key-bar"
    role="toolbar"
    aria-label="Number keys"
    :style="{ top: `${bottom}px` }"
    @pointerdown.prevent
    @mousedown.prevent
  >
    <template v-if="!activeField?.el.form">
      <button class="btn" @click="moveField(-1)">‹ Previous</button>
      <button class="btn" @click="moveField(1)">Next ›</button>
    </template>
    <button v-if="activeField?.negative" class="btn" aria-label="Plus or minus" @click="activeField?.flipSign()">±</button>
    <span class="spacer"></span>
    <button v-if="!activeField?.el.form" class="btn primary" @click="activeField?.el.blur()">Done</button>
  </div>
</template>
