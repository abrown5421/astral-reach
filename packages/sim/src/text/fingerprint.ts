// Short fingerprints of template sources (AR-0064), pinned in each version's fixture so any edit to
// a frozen template fails a test. One per text type (0116): a version's templates are frozen type
// by type. FNV-1a, 32 bits: enough to notice a change; not a security hash.

/** The fingerprint of one template source. */
export function templateFingerprint(source: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Each template's fingerprint in a version, by text type ID, in type order. */
export function templateFingerprints(
  sources: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.keys(sources)
      .sort()
      .map((type) => [type, templateFingerprint(sources[type] ?? '')]),
  );
}
