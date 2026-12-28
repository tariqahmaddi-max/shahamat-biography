import { createContext, useContext } from "react";

/** Edit-mode context: PersonPage provides it, every fixed label reads from it. */
export const EditCtx = createContext<{ editing: boolean; texts: Record<string, string> }>({ editing: false, texts: {} });
export const useEdit = () => useContext(EditCtx);

/** A fixed label that can be overridden per person (path: texts.<k>). */
export function T({ k, d }: { k: string; d: string }) {
  const { texts } = useEdit();
  return (
    <span data-e={`texts.${k}`} data-d={d}>
      {texts[k] ?? d}
    </span>
  );
}
