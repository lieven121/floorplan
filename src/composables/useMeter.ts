import { ref, shallowReactive, watch } from 'vue';
import { type BluetoothDevice, type GattServer, bluetooth } from '../meters/bluetooth';
import { DRIVERS } from '../meters/drivers';
import type { MeterEvent } from '../meters/types';
import { type ActiveField, activeField, moveField } from './useNumberKeys';

const TRIES = 6;
const TRY_MS = 12_000;

/** The laser meter: connected or not, and what it measured. */
export const meter = shallowReactive({
  status: 'off' as 'off' | 'connecting' | 'on' | 'lost',
  name: '',
  /** The running distance while the laser is on (mm). */
  live: null as number | null,
  /** The last measurement that was filled in, to measure it again. */
  last: null as { field: ActiveField; name: string; mm: number } | null,
  /** Why a measurement was not used. */
  notice: '',
  /** Why connecting failed. */
  error: '',
  /** The browser's list of meters should be on screen. */
  choosing: false,
});

const AUTO_KEY = 'floorplan.meter.autoNext';
const stored = () => {
  try {
    return localStorage.getItem(AUTO_KEY);
  } catch {
    return null;
  }
};
/** On to the next field after each measurement. Off: a new measurement replaces the one before. */
export const autoNext = ref(stored() !== '0');
watch(autoNext, (on) => {
  try {
    localStorage.setItem(AUTO_KEY, on ? '1' : '0');
  } catch {
    // Private browsing: it then only lasts until the page closes.
  }
});

let device: BluetoothDevice | null = null;
/** Goes up when connecting starts or stops, so an older attempt knows it is over. */
let session = 0;

/** Lets you choose a meter and connects to it. Call it from a click: the browser requires that. */
export async function connectMeter() {
  const bt = bluetooth();
  if (!bt || meter.choosing) return;
  meter.error = '';
  meter.choosing = true;
  let chosen: BluetoothDevice;
  try {
    chosen = await bt.requestDevice({
      filters: DRIVERS.flatMap((d) => d.filters),
      optionalServices: DRIVERS.flatMap((d) => d.services),
    });
  } catch (e) {
    meter.error = notChosen(e as Error);
    return;
  } finally {
    meter.choosing = false;
  }
  disconnectMeter();
  device = chosen;
  chosen.removeEventListener('gattserverdisconnected', onDropped);
  chosen.addEventListener('gattserverdisconnected', onDropped);
  await open();
}

/**
 * Always says something: the browser gives the same kind of error when you close
 * the list as when it never opened, e.g. because Bluetooth is off or not allowed.
 */
function notChosen(e: Error): string {
  if (/cancel/i.test(e.message)) {
    return 'No meter chosen. Was it not in the list? Turn on Bluetooth on the meter (it looks like “LDM-…”) and try again.';
  }
  return (
    `The browser did not open its list of meters (${e.message}) ` +
    'Check that Bluetooth is on, and that the browser may find nearby devices (older Android: use the location) in the settings of the phone.'
  );
}

/** Back to the same meter, e.g. after it switched itself off. */
export const reconnectMeter = () => open();

export function disconnectMeter() {
  session++;
  const old = device;
  device = null;
  meter.status = 'off';
  meter.live = meter.last = null;
  meter.notice = meter.error = '';
  old?.gatt?.disconnect();
}

function onDropped(e: Event) {
  if (e.target !== device || meter.status !== 'on') return;
  meter.live = null;
  void open(2);
}

async function open(tries = TRIES) {
  const d = device;
  const driver = DRIVERS.find((x) => x.matches(d?.name ?? ''));
  if (!d?.gatt || !driver) return;
  const mine = ++session;
  meter.status = 'connecting';
  meter.name = d.name ?? 'Laser meter';
  meter.error = '';
  // The first try often fails, also when the meter is right next to you.
  let reason = '';
  for (let i = 0; i < tries; i++) {
    const attempt = { over: false };
    try {
      await inTime(
        d.gatt.connect().then((server: GattServer) =>
          driver.start(server, (e) => {
            if (!attempt.over && mine === session) onMeter(e);
          }),
        ),
      );
      if (mine === session) meter.status = 'on';
      return;
    } catch (e) {
      reason = (e as Error).message;
      attempt.over = true;
      if (mine !== session) return;
      d.gatt.disconnect();
      await new Promise((r) => setTimeout(r, Math.min(3000, 400 * 2 ** i)));
      if (mine !== session) return;
    }
  }
  meter.status = 'lost';
  meter.error = `The connection failed ${tries} times. Is the meter on, and is its own app closed? (${reason})`;
}

function inTime(work: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('timeout')), TRY_MS)));
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

function onMeter(e: MeterEvent) {
  meter.notice = '';
  if (e.type === 'live') {
    meter.live = e.mm;
    return;
  }
  meter.live = null;
  if (e.type === 'problem') meter.notice = e.text;
  else fill(e.mm);
}

function fill(mm: number) {
  const field = activeField.value;
  const metres = `${(mm / 1000).toFixed(3)} m`;
  if (!field?.unit) {
    meter.notice = `${metres} not used: tap a length first`;
  } else if (!field.set(mm)) {
    meter.notice = `${metres} does not fit in ${field.name}`;
  } else {
    meter.last = { field, name: field.name, mm };
    // You are looking at the meter, not at the phone.
    navigator.vibrate?.(40);
    if (autoNext.value && !field.el.form) moveField(1, true);
  }
}

/** Back to the field of the last measurement; the next one replaces it. */
export function measureAgain() {
  const el = meter.last?.field.el;
  meter.last = null;
  meter.notice = '';
  if (el?.isConnected) el.focus();
}

// Keep the screen on: while you walk around with the meter nobody touches it.
let lock: { release(): Promise<void> } | null = null;
async function keepAwake() {
  const want = meter.status === 'on' && document.visibilityState === 'visible';
  const old = lock;
  lock = null;
  await old?.release().catch(() => {});
  if (want) lock = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null;
}
watch(() => meter.status, keepAwake);
document.addEventListener('visibilitychange', keepAwake);
