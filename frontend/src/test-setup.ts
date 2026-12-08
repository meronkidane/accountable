import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

import { installScreen } from "./test-screen";

afterEach(cleanup);

// jsdom leaves these out, and Radix and cmdk call them.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => undefined;
Element.prototype.scrollTo ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;

// Wide with a mouse, in light mode, unless a test asks for another screen.
beforeEach(installScreen);
