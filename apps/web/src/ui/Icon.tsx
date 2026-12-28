// Small inline icons (AR-0050, AR-0378): thin engineered line drawings (0118) in `currentColor`, so
// they take the text color. Meaning is never shown by color alone: each tone has its own shape
// (circle, check, triangle, octagon), and every use comes with text.
export type IconName = 'info' | 'success' | 'warning' | 'danger' | 'close' | 'lock';

const PATHS: Record<IconName, readonly string[]> = {
  // A circle with an "i".
  info: ['M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5Z', 'M8 7v4.5', 'M8 4.5v1'],
  // A circle with a check.
  success: ['M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5Z', 'M5 8.25l2 2l4-4.25'],
  // A triangle with "!".
  warning: ['M8 1.75L14.75 14H1.25Z', 'M8 6v4', 'M8 11.5v1'],
  // An octagon with a cross.
  danger: [
    'M5.25 1.75h5.5l3.5 3.5v5.5l-3.5 3.5h-5.5l-3.5-3.5v-5.5Z',
    'M5.75 5.75l4.5 4.5',
    'M10.25 5.75l-4.5 4.5',
  ],
  close: ['M3.5 3.5l9 9', 'M12.5 3.5l-9 9'],
  // A padlock: locked Insignia parts (AR-0387).
  lock: ['M3.25 7.25h9.5v7h-9.5Z', 'M5.25 7.25v-2.5a2.75 2.75 0 0 1 5.5 0v2.5', 'M8 10v1.75'],
};

export function Icon({ name, size = 16 }: { readonly name: IconName; readonly size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
