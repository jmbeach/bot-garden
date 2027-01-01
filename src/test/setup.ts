import '@testing-library/jest-dom/vitest';

// Tests must not reach a botsignal running on this machine. This request is
// never answered; tests that need an answer replace it with one they control.
globalThis.fetch = () => new Promise<Response>(() => {});
