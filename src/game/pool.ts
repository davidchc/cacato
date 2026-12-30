/**
 * Generic object pool to prevent repeated allocations during gameplay.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly factory: () => T;
  private readonly resetFn: (item: T) => void;

  constructor(factory: () => T, resetFn: (item: T) => void, initialSize = 0) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      this.items.push(this.factory());
    }
  }

  acquire(): T {
    const item = this.items.length > 0 ? this.items.pop()! : this.factory();
    this.resetFn(item);
    return item;
  }

  release(item: T): void {
    this.items.push(item);
  }

  get available(): number {
    return this.items.length;
  }
}
