// src/engine/heap.ts

import type { HeapObject } from "./types";

export class Heap {
  private objects: Map<string, HeapObject> = new Map();
  private counter = 0;

  allocate(type: "object" | "function" = "object"): HeapObject {
    const id = `obj_${this.counter++}`;

    const obj: HeapObject = {
      id,
      type,
      properties: new Map(),
      closureEnv: null,
    };

    this.objects.set(id, obj);
    return obj;
  }

  get(id: string) {
    return this.objects.get(id);
  }

  getAll() {
    return this.objects;
  }

  delete(id: string) {
    this.objects.delete(id);
  }

  clear() {
    this.objects.clear();
    this.counter = 0;
  }
}
