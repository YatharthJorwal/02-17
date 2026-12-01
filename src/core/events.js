// Tiny event emitter. on() returns the function that removes the listener.
export function createEmitter() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, new Set());
      map.get(name).add(fn);
      return () => map.get(name).delete(fn);
    },
    emit(name, data) {
      map.get(name)?.forEach((fn) => fn(data));
    },
  };
}
