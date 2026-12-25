<script setup lang="ts">
/** Connect a Bluetooth laser meter, so that measurements fill in the fields. */
import { computed, watch } from 'vue';
import { autoNext, connectMeter, disconnectMeter, meter, reconnectMeter } from '../composables/useMeter';
import { bluetooth } from '../meters/bluetooth';
import { DRIVERS } from '../meters/drivers';

const emit = defineEmits<{ close: [] }>();

const supported = !!bluetooth();
const why = window.isSecureContext
  ? 'This browser cannot connect to Bluetooth meters. Use Chrome or Edge on Android or on a computer; an iPhone cannot do it.'
  : 'Bluetooth only works when the app is opened over https (or on localhost).';
const models = DRIVERS.flatMap((d) => d.models);

const state = computed(() => {
  if (meter.choosing) return 'Choose your meter in the browser’s list…';
  return {
    off: 'Not connected',
    connecting: `Connecting to ${meter.name}…`,
    on: `Connected to ${meter.name}`,
    lost: `Lost ${meter.name}`,
  }[meter.status];
});

// Connected: straight on to measuring.
watch(
  () => meter.status,
  (s) => s === 'on' && emit('close'),
);
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <div class="dialog" role="dialog" aria-labelledby="meter-title">
      <h2 id="meter-title">Laser meter</h2>
      <p v-if="!supported" class="warn">{{ why }}</p>
      <template v-else>
        <p class="meter-state" :class="meter.status" role="status">{{ state }}</p>
        <p v-if="meter.error" class="warn">{{ meter.error }}</p>
        <p class="hint">
          Tap a length and press the button on the meter: the distance is filled in. Wrong? Tap
          <strong>Again</strong> and measure once more, or tap the field twice to type it.
        </p>
        <label class="check">
          <input v-model="autoNext" type="checkbox" />
          <span>Go to the next field after each measurement</span>
        </label>
      </template>
      <p class="hint">Works with: {{ models.join(', ') }}. Turn on Bluetooth on the meter and close its own app first.</p>
      <div class="row-actions end">
        <button class="btn" @click="emit('close')">Close</button>
        <template v-if="supported">
          <button v-if="meter.status !== 'off'" class="btn" @click="disconnectMeter">
            {{ meter.status === 'connecting' ? 'Stop' : 'Disconnect' }}
          </button>
          <button v-if="meter.status === 'off'" class="btn primary" :disabled="meter.choosing" @click="connectMeter">Connect</button>
          <button v-else-if="meter.status === 'lost'" class="btn primary" @click="reconnectMeter">Reconnect</button>
        </template>
      </div>
    </div>
  </div>
</template>
