// Component tests (0092): React Testing Library under jsdom. Unmount what each test rendered.
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());
