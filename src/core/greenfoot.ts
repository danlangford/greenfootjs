const keys = new Set<string>();
const sounds: string[] = [];

/** Drain sound requests after a simulation command. Audio playback stays in the site. */
export function takeSoundRequests(): string[] {
  return sounds.splice(0);
}

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/^arrow/, "")
    .replace(" ", "space");
}

/** Familiar utility methods used by Greenfoot-style student programs. */
export const Greenfoot = {
  getRandomNumber(max: number): number {
    if (!Number.isInteger(max) || max <= 0) {
      throw new Error("Random number limit must be a positive whole number.");
    }
    return Math.floor(Math.random() * max);
  },

  isKeyDown(key: string): boolean {
    return keys.has(normalizeKey(key));
  },

  /** Request playback of a named sound, without blocking an actor's turn. */
  playSound(name: string): void {
    if (typeof name === "string" && sounds.length < 16) {
      sounds.push(name);
    }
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
