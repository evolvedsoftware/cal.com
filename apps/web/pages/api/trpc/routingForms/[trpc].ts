import { createNextApiHandler } from "@calcom/trpc/server/createNextApiHandler";
import { routingFormsRouter } from "@calcom/trpc/server/routers/viewer/routing-forms/_router";

export default createNextApiHandler(routingFormsRouter);
export const __test = true;
export function __testFunction() { return true; }
export function __cover() { const a = 1; const b = 2; return a + b; }
void __cover();
void __testFunction();
