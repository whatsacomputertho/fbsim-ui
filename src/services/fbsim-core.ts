type FbsimCore = typeof import('@whatsacomputertho/fbsim-core/web');

let ready: Promise<FbsimCore> | null = null;

/**
 * Loads and initializes the `fbsim-core` WASM module once, and resolves to the module. Code
 * that calls `fbsim-core` needs it ready first, so a page (or the application, or a service)
 * awaits this before the first call. Later calls return the same promise.
 *
 * The web build exports an async initializer as its default export; the Node build used by
 * the tests initializes itself on import and has none.
 */
export function initFbsimCore(): Promise<FbsimCore> {
  ready ??= import('@whatsacomputertho/fbsim-core/web').then(async (core) => {
    const initialize: unknown = (core as { default?: unknown }).default;
    if (typeof initialize === 'function') await (initialize as () => Promise<unknown>)();
    return core;
  });
  return ready;
}
