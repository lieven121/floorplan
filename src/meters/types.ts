import type { BluetoothFilter, GattServer } from './bluetooth';

export type MeterEvent =
  /** Shown while measuring, never filled in: the laser is still on, or it is one step of a calculation. */
  | { type: 'live'; mm: number }
  /** A finished measurement, to fill in. */
  | { type: 'final'; mm: number }
  /** Something the user has to change on the meter. */
  | { type: 'problem'; text: string };

/**
 * One family of laser meters. To support another one: write a driver, add it to
 * `drivers.ts` and test its decoder with bytes recorded from the real meter.
 * The rest of the app only sees `MeterEvent`s.
 */
export interface MeterDriver {
  id: string;
  /** The meters it is known to work with, for the dialog. */
  models: string[];
  /** What the browser lists when you look for a meter. */
  filters: BluetoothFilter[];
  /** Every service the driver uses; the browser blocks the others. */
  services: string[];
  matches(deviceName: string): boolean;
  /** Starts listening, and sends the meter a start command if it needs one. */
  start(server: GattServer, emit: (e: MeterEvent) => void): Promise<void>;
}
