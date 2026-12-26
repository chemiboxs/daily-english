import { readStorage, writeStorage } from '../utils/storage';

/**
 * Keeps the weekly summary from being cleared by accident. It is chosen on the device, because everything in the code of the
 * app is public. This is no real protection: whoever can open the developer tools can remove it.
 */
const KEY = 'summaryPin';
/** A PIN that was chosen before the name changed still works. */
const readPin = (): string | null => readStorage(KEY) ?? readStorage('parentPin');

const hash = async (pin: string): Promise<string> => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`english-learner-app:${pin}`));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
};

export const hasPin = (): boolean => readPin() !== null;

export const savePin = async (pin: string): Promise<void> => writeStorage(KEY, await hash(pin));

export const isRightPin = async (pin: string): Promise<boolean> => readPin() === (await hash(pin));
