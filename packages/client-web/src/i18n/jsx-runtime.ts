/**
 * React's JSX runtime with one addition: text inside HTML and SVG elements, and
 * attributes people read, go through the translation. Vite uses this module for
 * all components (vite.config.ts), so they can simply contain English text.
 */
import * as runtime from "react/jsx-runtime";
import { localize } from "./index";

export { Fragment } from "react/jsx-runtime";

type Props = Record<string, unknown>;
const TEXT_ATTRIBUTES = ["title", "aria-label", "placeholder", "alt"] as const;
const isText = (value: unknown): value is string | number => typeof value === "string" || typeof value === "number";
const isNothing = (value: unknown) => value === null || value === undefined || typeof value === "boolean";

/** Neighboring pieces of text form one sentence; the array keeps its length, so React can still match its elements. */
export function localizeChildren(children: unknown): unknown {
  if (typeof children === "string") return localize(children);
  if (!Array.isArray(children)) return children;
  const result: unknown[] = [...children];
  for (let i = 0; i < result.length; i++) {
    if (!isText(result[i])) continue;
    let text = String(result[i]);
    let next = i + 1;
    for (; next < result.length && (isText(result[next]) || isNothing(result[next])); next++) {
      if (isText(result[next])) text += String(result[next]);
      result[next] = null;
    }
    result[i] = localize(text);
    i = next - 1;
  }
  return result;
}

export function localizeProps(type: unknown, props: Props): Props {
  if ((typeof type !== "string" && type !== runtime.Fragment) || props.translate === "no") return props;
  const result: Props = { ...props };
  if ("children" in props) result.children = localizeChildren(props.children);
  for (const name of TEXT_ATTRIBUTES) if (typeof props[name] === "string") result[name] = localize(props[name]);
  return result;
}

type Create = (type: never, props: unknown, key?: never) => unknown;
export const jsx = (type: unknown, props: Props, key?: unknown) => (runtime.jsx as Create)(type as never, localizeProps(type, props), key as never);
export const jsxs = (type: unknown, props: Props, key?: unknown) => (runtime.jsxs as Create)(type as never, localizeProps(type, props), key as never);
