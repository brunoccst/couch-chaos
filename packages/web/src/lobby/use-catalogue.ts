import type { Filter, Language } from '@couch-chaos/core';
import { useEffect, useState } from 'preact/hooks';

/** Written beside the pages by the build. See tools/build-packages/catalogue.ts. */
export type Catalogue = Record<
  string,
  { icon: string; steps: Record<Language, string[]>; filters?: readonly Filter[] } | undefined
>;

/** Null until it has been read. Empty if it cannot be, which leaves names and buttons. */
export function useCatalogue(): Catalogue | null {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  useEffect(() => {
    fetch('catalogue.json')
      .then((response) => response.json() as Promise<Catalogue>)
      .then(setCatalogue)
      .catch(() => setCatalogue({}));
  }, []);
  return catalogue;
}
