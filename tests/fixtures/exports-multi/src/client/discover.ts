/** What `discoverCatalog` found. */
export interface Discovery {
  /** Servers. */
  servers: string[];
}

/** A thing, declared as an interface and re-exported without `type`. */
export interface Thing {
  id: string;
}

/**
 * Discovers the servers a catalog lists, wherever the catalog is served (e.g. an mDNS host's `catalogUrl`). Then it
 * reads every card.
 *
 * @param catalogUrl - The catalog's URL.
 * @returns What it found.
 */
export async function discoverCatalog(catalogUrl: string): Promise<Discovery> {
  const url = 'https://example.com/*not-a-comment*/';
  return { servers: [catalogUrl, url] };
}
