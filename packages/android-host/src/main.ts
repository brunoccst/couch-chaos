/** The script that the Android app loads into its JavaScript engine. */
import { createBridge } from './index.ts';

Object.assign(globalThis, { couchChaos: createBridge() });
