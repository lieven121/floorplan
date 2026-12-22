/** The part of Web Bluetooth the meters use; TypeScript has no types for it. */
export interface GattCharacteristic extends EventTarget {
  readonly value?: DataView;
  startNotifications(): Promise<GattCharacteristic>;
  writeValueWithoutResponse(data: BufferSource): Promise<void>;
}
export interface GattService {
  getCharacteristic(uuid: string): Promise<GattCharacteristic>;
}
export interface GattServer {
  readonly connected: boolean;
  connect(): Promise<GattServer>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<GattService>;
}
export interface BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name?: string;
  readonly gatt?: GattServer;
}
export interface BluetoothFilter {
  namePrefix?: string;
  services?: string[];
}
export interface Bluetooth {
  requestDevice(options: { filters: BluetoothFilter[]; optionalServices: string[] }): Promise<BluetoothDevice>;
}

/** Undefined in Safari and Firefox, and on a page without https. */
export const bluetooth = () => (navigator as Navigator & { bluetooth?: Bluetooth }).bluetooth;

/** Calls `onData` for everything a characteristic sends. */
export async function listen(server: GattServer, service: string, characteristic: string, onData: (bytes: Uint8Array) => void) {
  const c = await (await server.getPrimaryService(service)).getCharacteristic(characteristic);
  c.addEventListener('characteristicvaluechanged', () => {
    const v = c.value;
    if (v) onData(new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice());
  });
  await c.startNotifications();
}
