// A short fingerprint of a template version's sources (AR-0064), pinned in its fixture so any edit
// to a frozen version fails a test. FNV-1a, 32 bits, over the sources in type order: enough to
// notice a change; not a security hash.

export function templateFingerprint(sources: Readonly<Record<string, string>>): string {
  const text = JSON.stringify(
    Object.keys(sources)
      .sort()
      .map((type) => [type, sources[type]]),
  );
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
