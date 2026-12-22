<script setup lang="ts">
/** One question with one field, instead of the browser's own prompt. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { Question } from '../composables/useAsk';
import NumField from './NumField.vue';

const props = defineProps<{ q: Question }>();

const root = ref<HTMLElement>();
const text = ref(props.q.type === 'text' ? props.q.value : '');
const number = ref(props.q.type === 'number' ? props.q.value : 0);
const numberOk = ref(true);
const ok = computed(() => (props.q.type === 'text' ? !!text.value.trim() : numberOk.value));

const cancel = () => props.q.done(null);
function submit() {
  if (ok.value) props.q.done(props.q.type === 'text' ? text.value.trim() : number.value);
}

/** While this is open, no key may reach the screens below. */
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    cancel();
  } else if (!root.value?.contains(e.target as Node)) e.stopImmediatePropagation();
}
onMounted(() => {
  addEventListener('keydown', onKey, { capture: true });
  addEventListener('popstate', cancel);
  const input = root.value?.querySelector('input');
  input?.focus();
  input?.select();
});
onBeforeUnmount(() => {
  removeEventListener('keydown', onKey, { capture: true });
  removeEventListener('popstate', cancel);
});
</script>

<template>
  <div ref="root" class="backdrop ask-backdrop" @click.self="cancel" @keydown.stop>
    <form class="dialog ask-dialog" role="dialog" aria-modal="true" aria-labelledby="ask-title" @submit.prevent="submit">
      <h2 id="ask-title">{{ q.title }}</h2>
      <label v-if="q.type === 'text'" class="field">
        <span class="field-label">{{ q.label }}</span>
        <input v-model="text" autocomplete="off" enterkeyhint="done" />
      </label>
      <NumField
        v-else
        v-model="number"
        :kind="q.kind"
        :label="q.label"
        :negative="q.negative"
        :min="q.min"
        :max="q.max"
        show-zero
        enterkeyhint="done"
        @valid="numberOk = $event"
      />
      <p v-if="q.hint" class="hint">{{ q.hint }}</p>
      <div class="row-actions end">
        <button type="button" class="btn" @click="cancel">Cancel</button>
        <button type="submit" class="btn primary" :disabled="!ok">{{ q.ok ?? 'OK' }}</button>
      </div>
    </form>
  </div>
</template>
