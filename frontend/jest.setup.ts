import "@testing-library/jest-dom";

// jsdom has no matchMedia. Default to "no preference"; a test can replace it to simulate
// reduced motion. Suites that run in the node environment (proxy.test.ts) have no window.
if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
