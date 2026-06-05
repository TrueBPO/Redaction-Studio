export const isTauri = typeof window !== 'undefined' && window.__TAURI__ !== undefined;

export const invoke = isTauri
  ? (cmd, args) => window.__TAURI__.core.invoke(cmd, args)
  : async (cmd) => { throw new Error('Not in Tauri — ' + cmd); };
