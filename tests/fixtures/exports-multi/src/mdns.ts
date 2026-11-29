/**
 * LAN advertising over mDNS.
 *
 * A separate entry point because it needs an optional peer.
 */

import type { Shape } from './core/shape.ts';

const QUOTE = /["'`]/;

/** Advertises a service vs. the default one. Resolves once it is out. */
// biome-ignore lint/suspicious/noExplicitAny: fixture
export function advertise(name: any): string {
  return `${name}`.replace(QUOTE, '');
}

/** A running advertisement. */
export interface Advertisement {
  stop(): void;
}

export type { Shape };
