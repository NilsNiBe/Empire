/** Development version of jsx-runtime.ts. */
import * as runtime from "react/jsx-dev-runtime";
import { localizeProps } from "./jsx-runtime";

export { Fragment } from "react/jsx-dev-runtime";

type Create = (type: never, props: unknown, ...rest: never[]) => unknown;
export const jsxDEV = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) =>
  (runtime.jsxDEV as Create)(type as never, localizeProps(type, props), ...(rest as never[]));
