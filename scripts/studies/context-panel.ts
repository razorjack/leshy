import type { Case } from "../climb/data.ts";

export type Phase = "pilot" | "transfer";
const panels = {
  pilot: {
    person: [
      "Rina Holm",
      "Amir Tahan",
      "Emil Voigt",
      "Ana de Mello",
      "Soraya Ziani",
      "Zoë Oster",
      "Bram Voss",
      "Věra Žitná",
      "Yael Lavi",
      "Caoimhe O'Daly",
      "Işıl Demir",
      "Nicolás Otero",
      "Дарья Орлова",
      "張 瑞文",
      "Inés Roca",
      "Đức Trần",
    ],
    org: [
      "Copper Lantern",
      "Vega Paper Co",
      "Żółty Most",
      "Verde Maia Lda",
      "Southfield Consulting",
      "Orbit Leaf",
      "Rive Blanche",
      "Alto Norte SA",
      "Hexa Kite",
      "Moss Bay Labs",
      "Zimní Svět",
      "Delta Vale Group",
      "Северный Сад",
      "青空商店",
      "Pond & Vale",
      "Linde Werk GmbH",
    ],
    tech: [
      "Restart Queue",
      "Active View",
      "Search Result",
      "Shared Buffer",
      "Image Cache",
      "Blue Green",
      "Save Snapshot",
      "Client State",
      "Server Room",
      "Node Memory",
      "Run History",
      "Export Plan",
      "Cancel Build",
      "Render Tree",
      "Project Home",
      "Debug Output",
    ],
    personLines: [
      ["I passed it to @ before lunch.", "I set it to @ before lunch."],
      ["@ wrote back about the crash.", "@ came back after the crash."],
      ["No reply from @ yet", "No data from @ yet"],
      ["Escalated by @ at noon", "Triggered by @ at noon"],
      ["Can @ sign off on the patch?", "Can @ show the patch?"],
      ["Die Rückfrage ging an @.", "Die Ausgabe ging an @."],
      ["@ | joined the call", "@ | opened the panel"],
      ["waiting on @ to approve", "waiting on @ to load"],
    ],
    orgLines: [
      ["We invoice @ every month.", "We run @ every month."],
      ["The contract with @ expired", "The link with @ expired"],
      ["@ will supply the replacement.", "@ will display the replacement."],
      ["Reseller / @ / overdue", "Component / @ / overdue"],
      ["Still waiting for the quote from @", "Still waiting for the output from @"],
      ["La facture est pour @.", "La commande ouvre @."],
      ["@ filed the warranty claim", "@ rendered the warranty claim"],
      ["Sent to the offices of @ yesterday", "Sent to the view called @ yesterday"],
    ],
  },
  transfer: {
    person: [
      "Jorge Nunes",
      "Damla Özkan",
      "Lucía del Río",
      "Ásta Eiríksdóttir",
      "Maja Górska",
      "Ayo Bello",
      "Aïcha Diop",
      "Ravi Iyer",
      "Mei Yamamoto",
      "Артур Бондар",
      "윤 지민",
      "Linh Phạm",
      "Freja Dahl",
      "Keira MacNeil",
      "Νίκη Γκίκα",
      "Emeka Obi",
    ],
    org: [
      "Iron Juniper",
      "Cerulean Loom Ltd",
      "Mare Chiaro",
      "Jardim Azul",
      "Mont Blanc Atelier",
      "Crane Bridge Partners",
      "Zielona Przystań",
      "Lunar Moss",
      "Pine Yard Foods",
      "Porto Vela",
      "Νέα Όψη",
      "Весняна Роса",
      "한빛 상사",
      "Mizu Drift KK",
      "Bois Dormant SAS",
      "Knoll + Fern",
    ],
    tech: [
      "Live Preview",
      "Attach Volume",
      "Transfer Mode",
      "Runtime Flags",
      "Output Channel",
      "Group Policy",
      "Object Storage",
      "Release Notes",
      "Last Update",
      "Delete Draft",
      "Pipeline Status",
      "Format Selection",
      "Build Details",
      "Input Source",
      "System Settings",
      "Control Center",
    ],
    personLines: [
      ["Do we have permission from @?", "Do we have input from @?"],
      ["@ has accepted the invite", "@ has shown the invite"],
      ["Repro steps courtesy of @.", "Repro steps copied from @."],
      ["Call back | @ | Friday", "Button text | @ | Friday"],
      ["This morning I spoke with @", "This morning I worked with @"],
      ["Zgłoszenie przesłał @.", "Na ekranie widać @."],
      ["It works for @ on mobile", "It works under @ on mobile"],
      ["@ (on duty) needs access", "@ (toolbar) needs focus"],
    ],
    orgLines: [
      ["The purchase order names @ as supplier.", "The purchase order shows @ as a tab."],
      ["@ renewed for a year", "@ refreshed after a year"],
      ["Have we paid @ twice?", "Have we clicked @ twice?"],
      ["Distribution partner -> @", "Navigation item -> @"],
      ["A refund was requested by @", "A refund was displayed in @"],
      ["El pago llegó a @.", "El enlace abre @."],
      ["We source the parts through @.", "We inspect the parts through @."],
      ["@ (our insurer) declined", "@ (dialog title) clipped"],
    ],
  },
};

const keys = {
  pilot: { person: ["file", "user"], org: ["request", "company"] },
  transfer: { person: ["field", "owner"], org: ["disk", "firm"] },
} as const;

export const placements = ["early", "middle", "late"] as const;
export const lengths = [8, 20, 36] as const;
const contexts = ["neutral", "related"] as const;

const variants = (phase: Phase, role: "person" | "org", text: string) => {
  const versions = [{ format: "alone", prefix: "", input: text }];
  for (const length of lengths) {
    for (const [index, position] of placements.entries()) {
      const offset = [2, length / 2, length - 2][index]!;
      for (const [choice, context] of contexts.entries()) {
        const key = keys[phase][role][choice]!;
        const lines = Array.from({ length }, (_, i) =>
          phase === "pilot"
            ? "trace read " + key + " page=" + (i % 2) + " ok"
            : "debug: " + key + " status=" + (i % 2) + " ready",
        );
        const prefix = lines.slice(0, offset).join("\n") + "\n";
        versions.push({
          format: [length, position, context].join("-"),
          prefix,
          input: prefix + text + "\n" + lines.slice(offset).join("\n"),
        });
      }
    }
  }
  return versions;
};

export const contextCases = (phase: Phase): Case[] => {
  const panel = panels[phase];
  const rows: Case[] = [];
  for (const role of ["person", "org"] as const) {
    const layouts = role === "person" ? panel.personLines : panel.orgLines;
    for (const [layout, templates] of layouts.entries()) {
      for (const [i, name] of panel[role].entries()) {
        for (const [side, template] of templates.entries()) {
          const value = side ? panel.tech[i]! : name;
          const text = template.replace("@", value);
          for (const { format, prefix, input } of variants(phase, role, text)) {
            const start = prefix.length + template.indexOf("@");
            const gold = side ? [] : [{ start, end: start + value.length, type: role }];
            rows.push({ id: [role, layout, i, side, format].join("/"), input, format, gold });
          }
        }
      }
    }
  }
  return rows;
};
