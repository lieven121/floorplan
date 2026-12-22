import { shallowRef } from 'vue';
import type { LengthUnit } from '../model/schema';

/** The number field being typed in, for the bar above the phone's keyboard. */
export interface ActiveField {
  readonly el: HTMLInputElement;
  readonly negative: boolean;
  /** The unit it shows, if it holds a length: a laser meter can fill it in. */
  readonly unit: LengthUnit | null;
  /** What to call it: "W3" or its label. */
  readonly name: string;
  flipSign(): void;
  /** Fills in a measured length; false when it does not fit. */
  set(mm: number): boolean;
  /** Brings up the keyboard, which stays away while a meter is connected. */
  type(): void;
}
export const activeField = shallowRef<ActiveField | null>(null);

/** Asks the form what to do when there is no field left in that direction. */
export const FIELDS_END = 'fieldsend';
export interface FieldsEnd {
  dir: 1 | -1;
  /** The `data-seq` of the field, if it has one. */
  seq?: string;
}

const shown = (el: HTMLElement) => el.getClientRects().length > 0 && !el.closest('details:not([open])');

/**
 * To the next or previous number field of the same form (`data-fields`).
 * Fields with a `data-seq` go to the next one with the same: from wall length
 * to wall length, the way you walk round a room. With `lengths` it skips the
 * fields a laser meter cannot fill in.
 */
export function moveField(dir: 1 | -1, lengths = false) {
  const el = activeField.value?.el;
  if (!el) return;
  const root = el.closest('[data-fields], .elec-panel, .dialog, .sheet') ?? document;
  const seq = el.dataset.seq;
  const list = [...root.querySelectorAll<HTMLInputElement>('input[data-num]')].filter(
    (x) => x === el || (!x.disabled && shown(x) && (!seq || x.dataset.seq === seq) && (!lengths || x.dataset.num === 'length')),
  );
  const next = list[list.indexOf(el) + dir];
  if (next) {
    next.focus();
    return;
  }
  const e = new CustomEvent<FieldsEnd>(FIELDS_END, { bubbles: true, cancelable: true, detail: { dir, seq } });
  if (el.dispatchEvent(e) && dir === 1) el.blur();
}
