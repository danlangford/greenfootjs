const keys = new Set<string>();

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/^arrow/, "")
    .replace(" ", "space");
}

/** Familiar utility methods used by Greenfoot-style student programs. */
export const Greenfoot = {
  getRandomNumber(max: number): number {
    return Math.floor(Math.random() * max);
  },

  isKeyDown(key: string): boolean {
    return keys.has(normalizeKey(key));
  },

  // The simulation worker calls these to relay keyboard events.
  setKey(key: string, down: boolean): void {
    if (down) {
      keys.add(normalizeKey(key));
    } else {
      keys.delete(normalizeKey(key));
    }
  },

  clearKeys(): void {
    keys.clear();
  },
};
