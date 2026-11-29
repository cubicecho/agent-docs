/**
 * Advertise and discover {@link Discovery | demo servers}.
 *
 * A second paragraph that the index leaves out.
 */

export { type Discovery, discoverCatalog, Thing } from './client/discover.ts';
export { FinishReason, renamed as aliased } from './core/vocab.ts';
export * from './core/all.ts';
export * as helpers from './core/helpers.ts';
export { DiscoveryError, type FetchSettings } from '@demo/core';

/** The version this build reports, e.g. `1.0.0`. */
export const VERSION = '1.0.0';
