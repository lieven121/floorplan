import { listen } from './bluetooth';
import type { MeterDriver, MeterEvent } from './types';

/**
 * Laserliner LaserRange-Master T4 Pro. It announces itself as "LDM-…" and sends
 * lines of text, cut into pieces of at most 20 bytes:
 *
 *   MS:2.007m ;0;4;2;90.0\r\n
 *      distance;mode;step;measured from;tilt°
 *
 * Worked out from a recording, there is no documentation. Mode 0 repeats step 0
 * while the laser is on and ends with step 4. The other modes send each
 * measurement with its step (0, 1, …), and the result with the last step again.
 */
const SERVICE = '0000ffb0-0000-1000-8000-00805f9b34fb';
const DATA = '0000ffb2-0000-1000-8000-00805f9b34fb';

const DISTANCE = '0';
/** Modes whose result is a length you can fill in, and their last step. */
const RESULT_IS_LENGTH: Record<string, string> = { '1': '1', '5': '0' };
/** Area and volume: the sides are lengths, the result is not (it says "m" all the same). */
const SIDES_ARE_LENGTHS: Record<string, string> = { '3': '1', '4': '2' };

export function laserlinerDecoder(): (bytes: Uint8Array) => MeterEvent[] {
  let buffer = '';
  /** The mode and step of the line before, when that was the last side of a calculation. */
  let ended = '';

  function line(text: string): MeterEvent | null {
    // Without a distance: only the measuring point was changed.
    const m = /^MS:\s*(\d+(?:\.\d+)?)\s*([^\s;]*)\s*;(\d+);(\d+);/.exec(text);
    if (!m) return null;
    const [, value, unit, mode, step] = m;
    if (unit !== 'm') return { type: 'problem', text: 'Set the meter to metres (m)' };
    const mm = Math.round(Number(value) * 1000);
    if (mode === DISTANCE) {
      ended = '';
      return { type: step === '4' ? 'final' : 'live', mm };
    }
    const key = `${mode};${step}`;
    const isResult = ended === key;
    ended = !isResult && step === (RESULT_IS_LENGTH[mode] ?? SIDES_ARE_LENGTHS[mode]) ? key : '';
    if (mode in SIDES_ARE_LENGTHS) return isResult ? null : { type: 'final', mm };
    return { type: isResult ? 'final' : 'live', mm };
  }

  return (bytes) => {
    buffer += String.fromCharCode(...bytes);
    const lines = buffer.split('\r\n');
    buffer = lines.pop()!.slice(-200);
    return lines.map(line).filter((e) => e !== null);
  };
}

export const laserliner: MeterDriver = {
  id: 'laserliner-ldm',
  models: ['Laserliner LaserRange-Master T4 Pro'],
  filters: [{ namePrefix: 'LDM-' }],
  services: [SERVICE],
  matches: (name) => name.startsWith('LDM-'),
  async start(server, emit) {
    const decode = laserlinerDecoder();
    await listen(server, SERVICE, DATA, (bytes) => decode(bytes).forEach(emit));
  },
};
