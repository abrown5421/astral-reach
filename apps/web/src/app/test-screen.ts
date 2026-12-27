// Test helpers: make `matchMedia` report a desktop or small screen (jsdom's window is 1024 wide).
import { vi } from 'vitest';

export function screenWidth(small: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: small,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}
