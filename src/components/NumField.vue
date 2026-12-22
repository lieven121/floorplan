<script setup lang="ts">
/**
 * Number input that keeps what you type while you type it ("3." stays "3.")
 * and stores millimetres (or degrees, or a plain number). Accepts a comma as
 * decimal separator. Leaving it empty puts the old value back, unless empty
 * means something (`clearable`).
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { type ActiveField, activeField, moveField } from '../composables/useNumberKeys';
import { meter } from '../composables/useMeter';
import { type FieldKind, flipSign, formatInput, parseField } from '../units';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
  modelValue: number | undefined;
  kind: FieldKind;
  label?: string;
  /** Emptying the field emits `clear` (go back to the default). */
  clearable?: boolean;
  /** A minus sign makes sense here. */
  negative?: boolean;
  /** Show 0 as "0"; otherwise 0 is an empty field (not measured yet). */
  showZero?: boolean;
  /** In stored units (mm for lengths). */
  min?: number;
  max?: number;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: number]; clear: []; valid: [ok: boolean] }>();

function format(v: number | undefined): string {
  if (v === undefined) return '';
  if (v === 0 && props.showZero) return '0';
  return props.kind === 'deg' || props.kind === 'num' ? String(Number(v.toFixed(2))) : formatInput(v, props.kind);
}

const input = ref<HTMLInputElement>();
const text = ref(format(props.modelValue));
const invalid = ref(false);
let focused = false;

const unit = computed(() => (props.kind === 'deg' || props.kind === 'num' ? null : props.kind));
/** With a meter connected the keyboard only comes up when you ask for it. */
const typing = ref(false);
const quiet = computed(() => meter.status === 'on' && !!unit.value && !typing.value);

watch(
  () => [props.modelValue, props.kind] as const,
  () => {
    if (!focused) text.value = format(props.modelValue);
  },
);

function read(t: string) {
  text.value = t;
  const r = parseField(t, props.kind, props);
  invalid.value = r.state === 'invalid';
  emit('valid', r.state === 'ok');
  if (r.state === 'ok') emit('update:modelValue', r.value);
  else if (r.state === 'empty' && props.clearable) emit('clear');
}

const field: ActiveField = {
  get el() {
    return input.value!;
  },
  get negative() {
    return !!props.negative;
  },
  get unit() {
    return unit.value;
  },
  get name() {
    return input.value?.dataset.name ?? props.label ?? 'this field';
  },
  flipSign: () => read(flipSign(text.value)),
  set(mm) {
    if (mm < (props.min ?? -Infinity) || mm > (props.max ?? Infinity)) return false;
    text.value = format(mm);
    invalid.value = false;
    emit('valid', true);
    emit('update:modelValue', mm);
    void nextTick(() => focused && input.value?.select());
    return true;
  },
  type() {
    const el = input.value;
    if (!el) return;
    // The keyboard looks at this when the field gets the focus, so not on the next tick.
    el.inputMode = 'decimal';
    el.blur();
    typing.value = true;
    el.focus();
  },
};

function onFocus() {
  focused = true;
  activeField.value = field;
  input.value?.select();
}

function onBlur() {
  focused = false;
  typing.value = false;
  invalid.value = false;
  text.value = format(props.modelValue);
  if (activeField.value === field) activeField.value = null;
}
onBeforeUnmount(() => {
  if (activeField.value === field) activeField.value = null;
});

/** A second tap on the same field: you want to type. */
let wasFocused = false;
function onDown() {
  wasFocused = focused;
}
function onTap() {
  if (wasFocused && quiet.value) field.type();
}

/** Enter goes to the next field, except in a dialog, where it confirms. */
function onEnter(e: KeyboardEvent) {
  if (input.value?.form || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  moveField(1);
}
</script>

<template>
  <label class="field">
    <span v-if="label" class="field-label">{{ label }}</span>
    <input
      ref="input"
      enterkeyhint="next"
      v-bind="$attrs"
      type="text"
      :inputmode="quiet ? 'none' : 'decimal'"
      autocomplete="off"
      :data-num="unit ? 'length' : 'number'"
      :class="{ invalid }"
      :value="text"
      @input="read(($event.target as HTMLInputElement).value)"
      @focus="onFocus"
      @pointerdown="onDown"
      @click="onTap"
      @blur="onBlur"
      @keydown.enter="onEnter"
    />
  </label>
</template>
