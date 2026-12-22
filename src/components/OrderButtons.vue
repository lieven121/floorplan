<script setup lang="ts">
/** Moves an item up or down its list. */
defineProps<{ index: number; count: number }>();
const emit = defineEmits<{ move: [dir: -1 | 1] }>();
</script>

<template>
  <div class="field">
    <span class="field-label">Order in the list</span>
    <span class="order-buttons">
      <button class="btn icon" aria-label="Move up the list" title="Up the list (drawn below)" :disabled="index === 0" @click="emit('move', -1)">↑</button>
      <button class="btn icon" aria-label="Move down the list" title="Down the list (drawn on top)" :disabled="index === count - 1" @click="emit('move', 1)">↓</button>
    </span>
  </div>
</template>
