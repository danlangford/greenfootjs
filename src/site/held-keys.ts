/** Multiple input sources can hold the same key without releasing each other. */
export class HeldKeys {
  private sources = new Map<string, string>();

  private readonly changed: (key: string, down: boolean) => void;

  constructor(changed: (key: string, down: boolean) => void) {
    this.changed = changed;
  }

  isDown(key: string): boolean {
    return [...this.sources.values()].includes(key);
  }

  press(source: string, key: string): void {
    if (this.sources.get(source) === key) {
      return;
    }
    this.release(source);
    const alreadyDown = this.isDown(key);
    this.sources.set(source, key);
    if (!alreadyDown) {
      this.changed(key, true);
    }
  }

  release(source: string): void {
    const key = this.sources.get(source);
    if (key !== undefined) {
      this.sources.delete(source);
      if (!this.isDown(key)) {
        this.changed(key, false);
      }
    }
  }

  releasePrefix(prefix: string): void {
    for (const source of this.sources.keys()) {
      if (source.startsWith(prefix)) {
        this.release(source);
      }
    }
  }

  clear(): void {
    this.releasePrefix("");
  }
}
