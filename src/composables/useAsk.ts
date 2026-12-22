import { shallowRef } from 'vue';
import type { FieldKind } from '../units';

interface AskBase {
  title: string;
  label: string;
  hint?: string;
  /** Text on the confirm button. */
  ok?: string;
}
export interface AskText extends AskBase {
  type: 'text';
  value: string;
}
export interface AskNumber extends AskBase {
  type: 'number';
  value: number;
  kind: FieldKind;
  negative?: boolean;
  min?: number;
  max?: number;
}
export type Question = (AskText | AskNumber) & { done: (answer: string | number | null) => void };

/** The question on screen (AskDialog, in App.vue). */
export const question = shallowRef<Question | null>(null);

function ask(q: AskText | AskNumber): Promise<string | number | null> {
  question.value?.done(null);
  return new Promise((resolve) => {
    question.value = {
      ...q,
      done(answer) {
        question.value = null;
        resolve(answer);
      },
    };
  });
}

/** Asks for a name. Null when cancelled; never empty. */
export const askText = (q: Omit<AskText, 'type'>) => ask({ type: 'text', ...q }) as Promise<string | null>;

/** Asks for a number, in stored units (mm for lengths). Null when cancelled. */
export const askNumber = (q: Omit<AskNumber, 'type'>) => ask({ type: 'number', ...q }) as Promise<number | null>;
