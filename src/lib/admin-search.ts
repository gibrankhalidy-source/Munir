export type AdminSearchIntent =
  | { kind: "submission"; id: number; code: string }
  | { kind: "essay"; id: number }
  | { kind: "query"; query: string };

type Listener = (intent: AdminSearchIntent) => boolean;

const listeners = new Set<Listener>();
let pending: AdminSearchIntent | null = null;

export function dispatchSearchIntent(intent: AdminSearchIntent): void {
  let handled = false;
  listeners.forEach((listener) => {
    if (listener(intent)) handled = true;
  });
  if (!handled) pending = intent;
}

export function subscribeSearchIntent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function takeSearchIntent(): AdminSearchIntent | null {
  const intent = pending;
  pending = null;
  return intent;
}
