import { createStore, patchStore, type WritableStore } from '@/shared/store';

/** Transient UI state shared by the canvas and the React UI. Not part of the research record. */
export interface InteractionState {
  readonly selectedId: string | null;
  readonly draggingId: string | null;
}

export type InteractionStore = WritableStore<InteractionState>;

export const createInteractionStore = (): InteractionStore =>
  createStore<InteractionState>({ selectedId: null, draggingId: null });

export const select = (store: InteractionStore, selectedId: string | null): void => {
  patchStore(store, { selectedId });
};

export const setDragging = (store: InteractionStore, draggingId: string | null): void => {
  patchStore(store, { draggingId });
};
