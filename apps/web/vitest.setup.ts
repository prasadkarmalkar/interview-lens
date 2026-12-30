// Runs before every test file.

// Adds DOM checks such as expect(element).toBeInTheDocument().
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  // Remove whatever the test rendered, so the next test starts with an empty page.
  cleanup();
  sessionStorage.clear();
});
