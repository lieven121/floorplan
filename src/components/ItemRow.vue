<script setup lang="ts">
/**
 * One door, stairs, chimney or piece of furniture in the room editor: a line
 * you can tap, that opens into its fields. The fields you nearly always need
 * come first; the others are under More. Remove sits apart from the rest.
 */
import AppIcon from './AppIcon.vue';

defineProps<{
  id: string;
  title: string;
  detail?: string;
  /** Shown in red, also while the item is closed. */
  problem?: string;
  color?: string;
  active: boolean;
  /** What Remove says to a screen reader: "Remove the door". */
  removeLabel: string;
}>();
/** More is open (shared by all items of the same kind). */
const more = defineModel<boolean>('more', { default: false });
const emit = defineEmits<{ toggle: []; remove: [] }>();
</script>

<template>
  <div class="item" :class="{ active, bad: !!problem }" :data-item="id" data-fields>
    <button class="item-head" :aria-expanded="active" @click="emit('toggle')">
      <span v-if="color" class="item-color" :style="{ background: color }"></span>
      <span class="item-title">{{ title }}</span>
      <small>{{ detail }}</small>
      <span class="item-arrow" aria-hidden="true">{{ active ? '▴' : '▾' }}</span>
    </button>
    <small v-if="problem" class="residual bad-text">{{ problem }}</small>
    <div v-if="active" class="item-body">
      <div class="item-fields"><slot /></div>
      <slot name="note" />
      <template v-if="$slots.more">
        <button class="more-btn" :aria-expanded="more" @click="more = !more">{{ more ? 'Less ▴' : 'More ▾' }}</button>
        <div v-if="more" class="item-fields"><slot name="more" /></div>
      </template>
      <slot name="group" />
      <div class="item-actions">
        <slot name="actions" />
        <span class="spacer"></span>
        <button class="btn danger" :aria-label="removeLabel" :title="removeLabel" @click="emit('remove')">
          <AppIcon name="trash" /> Remove
        </button>
      </div>
    </div>
  </div>
</template>
