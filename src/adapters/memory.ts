import type {
  ActionStep,
  AdapterHealth,
  ComputerAdapter,
  NetworkEvent,
  PixelFrame,
  RawElement,
  RawObservation,
} from '../types.js';

export type MemoryReaction = (
  step: ActionStep,
  adapter: MemoryAdapter,
) => void | Promise<void>;

export interface MemoryAdapterOptions {
  name?: string;
  kind?: string;
  onPerform?: MemoryReaction;
}

/**
 * Deterministic in-memory computer adapter for unit tests, the CLI demo and
 * benchmark fixtures. It intentionally has no browser/OS privileges.
 */
export class MemoryAdapter implements ComputerAdapter {
  readonly name: string;
  readonly kind: string;
  private state: RawObservation;
  private readonly networkQueue: NetworkEvent[] = [];
  private readonly onPerform?: MemoryReaction;

  constructor(initial: RawObservation, options: MemoryAdapterOptions = {}) {
    this.state = structuredClone(initial);
    this.name = options.name ?? 'memory-adapter';
    this.kind = options.kind ?? 'memory';
    this.onPerform = options.onPerform;
  }

  async observe(): Promise<RawObservation> {
    const network = this.networkQueue.splice(0, this.networkQueue.length);
    return { ...structuredClone(this.state), network };
  }

  async perform(step: ActionStep): Promise<void> {
    const element = this.getElement(step.ref);
    if (!element) throw new Error(`MemoryAdapter: ref ${step.ref} does not exist`);
    if (element.enabled === false) throw new Error(`MemoryAdapter: ref ${step.ref} is disabled`);

    if (step.op === 'fill' || step.op === 'select') {
      this.updateElement(step.ref, { value: step.value ?? '' });
    } else if (step.op === 'check') {
      this.updateElement(step.ref, { checked: true });
    } else if (step.op === 'uncheck') {
      this.updateElement(step.ref, { checked: false });
    }

    if (this.onPerform) await this.onPerform(step, this);
  }

  async health(): Promise<AdapterHealth> {
    return {
      name: this.name,
      kind: this.kind,
      ok: true,
      detail: 'in-memory fixture adapter; no real browser or desktop access',
    };
  }

  getState(): RawObservation {
    return this.state;
  }

  getElement(ref: string): RawElement | undefined {
    return this.state.elements.find((element) => element.ref === ref);
  }

  /** Helper methods below always advance epoch so the engine sees a new revision. */
  updateElement(ref: string, patch: Partial<RawElement>): this {
    const element = this.getElement(ref);
    if (!element) throw new Error(`MemoryAdapter: ref ${ref} does not exist`);
    Object.assign(element, patch);
    this.state.epoch += 1;
    return this;
  }

  addElement(element: RawElement): this {
    this.state.elements.push(structuredClone(element));
    this.state.epoch += 1;
    return this;
  }

  removeElement(ref: string): this {
    this.state.elements = this.state.elements.filter((element) => element.ref !== ref);
    this.state.epoch += 1;
    return this;
  }

  setElements(elements: RawElement[]): this {
    this.state.elements = structuredClone(elements);
    this.state.epoch += 1;
    return this;
  }

  queueNetwork(event: NetworkEvent): this {
    this.networkQueue.push({ ...event });
    this.state.epoch += 1;
    return this;
  }

  setInterruption(reason: string | null): this {
    this.state.interruption = reason;
    return this;
  }

  setPixels(ref: string, pixels: PixelFrame): this {
    if (!this.state.pixels) this.state.pixels = {};
    this.state.pixels[ref] = structuredClone(pixels);
    this.state.epoch += 1;
    return this;
  }

  setUrl(url: string): this {
    this.state.url = url;
    this.state.epoch += 1;
    return this;
  }

  replaceState(next: RawObservation): this {
    this.state = structuredClone(next);
    return this;
  }
}
