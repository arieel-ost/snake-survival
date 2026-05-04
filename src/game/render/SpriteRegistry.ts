import type { Container } from 'pixi.js';

export class SpriteRegistry<T extends Container = Container> {
  private readonly items = new Map<string, T>();

  get(id: string) {
    return this.items.get(id);
  }

  set(id: string, item: T) {
    this.items.set(id, item);
  }

  sweep(activeIds: Set<string>, onRemove: (item: T) => void) {
    for (const [id, item] of this.items) {
      if (!activeIds.has(id)) {
        onRemove(item);
        this.items.delete(id);
      }
    }
  }

  clear(onRemove: (item: T) => void) {
    for (const item of this.items.values()) {
      onRemove(item);
    }
    this.items.clear();
  }
}
