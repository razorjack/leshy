import { inputs } from "../../edition2/application.ts";
import { scenarios, settings } from "./fixtures.ts";

export const reset = "\x1b[0m";
export const multisite = ["old", "substitutions"];
export const revisionSuites = () => {
  const publicRows = inputs().panel.flatMap((p) => p.rows.map(({ input }) => ({ input })));
  const crossed = ["old", "new", "substitutions"].map((suite) => ({
    name: suite,
    rows: scenarios(suite).flatMap(({ row }) => settings(row).cells.map((input) => ({ input }))),
  }));
  return [
    { name: "public", rows: publicRows },
    { name: "reset", rows: publicRows.map(({ input }) => ({ input: input + reset })) },
    ...crossed,
    {
      name: "sites",
      rows: multisite.flatMap((suite) =>
        scenarios(suite).flatMap(({ row }) =>
          settings(row)
            .singles.flat()
            .map((input) => ({ input })),
        ),
      ),
    },
  ];
};
