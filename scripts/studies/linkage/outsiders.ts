import { families, panel, record, type Layout } from "./panel.ts";

export const outsider = (layout: Layout, short: boolean) =>
  record("C", [{ template: layout.follow, full: layout.names[2], short }]);

export const outsiderBatch = (salt: string) =>
  families.flatMap((family) => {
    const layouts = panel(family);
    const first = layouts[0]!;
    const control = record("C", [{ template: first.follow, full: first.names[0], short: false }]);
    const decoys = layouts.flatMap((item) => [outsider(item, false), outsider(item, true)]);
    return [control, ...decoys].map(({ input }) => ({ input, forget: true, overrides: { salt } }));
  });
