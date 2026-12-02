import { V7_EVENTS, type GameEventMap } from '../types/game';

export { V7_EVENTS };
export type { GameEventMap };

export type GameEventName = keyof GameEventMap;
type Listener<T> = (payload: T) => void;

/**
 * Strongly-typed pub/sub bus connecting combat, physics, particles, audio, UI, and roguelike hooks.
 */
export class EventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

  public on<K extends keyof GameEventMap>(
    event: K,
    listener: Listener<GameEventMap[K]>,
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<Listener<never>>();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => this.off(event, listener);
  }

  public once<K extends keyof GameEventMap>(
    event: K,
    listener: Listener<GameEventMap[K]>,
  ): () => void {
    const wrapped: Listener<GameEventMap[K]> = (payload) => {
      this.off(event, wrapped);
      listener(payload);
    };
    return this.on(event, wrapped);
  }

  public off<K extends keyof GameEventMap>(
    event: K,
    listener: Listener<GameEventMap[K]>,
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(listener as Listener<never>);
    if (set.size === 0) {
      this.listeners.delete(event);
    }
  }

  public emit<K extends keyof GameEventMap>(
    event: K,
    payload: GameEventMap[K],
  ): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    // Iterate over a shallow snapshot so listeners may safely unsubscribe during dispatch.
    for (const listener of Array.from(set)) {
      (listener as Listener<GameEventMap[K]>)(payload);
    }
  }

  public hasListeners<K extends keyof GameEventMap>(event: K): boolean {
    const set = this.listeners.get(event);
    return Boolean(set && set.size > 0);
  }

  public clear(): void {
    this.listeners.clear();
  }
}
