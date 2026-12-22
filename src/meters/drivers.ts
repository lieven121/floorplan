import { laserliner } from './laserliner';
import type { MeterDriver } from './types';

/** Every meter the app can connect to. */
export const DRIVERS: MeterDriver[] = [laserliner];
