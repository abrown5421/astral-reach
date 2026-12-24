// Small inline icons (AR-0050) drawn in `currentColor`, so they take the text color. Meaning is
// never shown by color alone: each tone has its own shape, and every use comes with text.
export type IconName = 'info' | 'success' | 'warning' | 'danger' | 'close';

const PATHS: Record<IconName, string> = {
  info: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm-.75 3.5h1.5V6h-1.5V4.5Zm0 2.75h1.5v4.25h-1.5V7.25Z',
  success: 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm-1 10.06L3.94 8 5 6.94l2 2 4-4L12.06 6 7 11.06Z',
  warning: 'M8 1 .5 14.5h15L8 1Zm-.75 4.5h1.5v4.5h-1.5V5.5Zm0 5.75h1.5v1.5h-1.5v-1.5Z',
  danger:
    'M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1L5.1 1Zm.84 3.88L4.88 5.94 6.94 8l-2.06 2.06 1.06 1.06L8 9.06l2.06 2.06 1.06-1.06L9.06 8l2.06-2.06-1.06-1.06L8 6.94 5.94 4.88Z',
  close:
    'm4.03 2.97 3.97 3.97 3.97-3.97 1.06 1.06L9.06 8l3.97 3.97-1.06 1.06L8 9.06l-3.97 3.97-1.06-1.06L6.94 8 2.97 4.03l1.06-1.06Z',
};

export function Icon({ name, size = 16 }: { readonly name: IconName; readonly size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path fillRule="evenodd" d={PATHS[name]} />
    </svg>
  );
}
