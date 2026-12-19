import type { PrecisionCase } from "./precision.ts";

const cases = {
  explore: {
    controls: [
      "Remote Desktop",
      "Data Export",
      "Network Settings",
      "Package Registry",
      "Display Options",
      "Job Watcher",
      "Job Scheduler",
      "Audio Player",
      "Add Account",
      "Control Panel",
      "User Group",
      "Save As",
      "Close Window",
      "Retry Connection",
      "Active Sessions",
      "Edit Profile",
      "Sign In",
      "Print Preview",
      "Zoom Out",
      "System Preferences",
    ],
    names: ["Job Taylor", "Lea Fleming", "Max Read", "Anne Ray", "Grace Walker"],
    frames: [
      '<button aria-label="@"></button>',
      "<menuitem>@</menuitem>",
      'button[name="@"]',
      'getByRole("button", { name: "@" })',
      'role=button name="@" disabled=false',
      '{"role":"button","name":"@","disabled":false}',
      '- button "@" [disabled]',
      '    menuitem "@"',
      "button: @\nstate: enabled",
      'MenuItem(label: "@")',
      '<input placeholder="@" type="text">',
      'select option="@"',
    ],
  },
  confirm: {
    controls: [
      "Local Admin",
      "Image Import",
      "Device Settings",
      "Container Registry",
      "Browser Options",
      "Job Controller",
      "Job Runner",
      "Video Player",
      "View History",
      "Advanced Search",
      "Security Group",
      "Export As",
      "Open Window",
      "Reset Connection",
      "Recent Items",
      "Update Profile",
      "Log Out",
      "Page Setup",
      "Zoom In",
      "Privacy Preferences",
    ],
    names: ["Job Lane", "Inga Berger", "Mark Page", "Rita Hall", "April Fox"],
    frames: [
      "<a href='#' aria-label='@'></a>",
      "<option selected>@</option>",
      "menuitem[name='@']",
      "screen.findByRole('menuitem', {name:'@'})",
      "role=menuitem name='@' selected=true",
      '{"type":"row","role":"menuitem","name":"@"}',
      '- menuitem "@" [expanded]',
      '  button "@"',
      "menu: @\r\nactive: true",
      "Menu(button: '@')",
      "<textarea placeholder='@'></textarea>",
      "dialog caption='@'",
    ],
  },
};

type Split = keyof typeof cases;

type Detail = { key: string; value: string; type: string };

const render = (split: Split, layout: number, index: number) => {
  const { controls, frames, names } = cases[split];
  const frame = frames[layout]!;
  const control = controls[index]!;
  const person = names[index % names.length]!;
  const legal = control + (split === "explore" ? " Ltd" : " GmbH");
  const firm = {
    key: split === "explore" ? "\ncompany" : "\r\norganization",
    value: split === "explore" ? "Grove Rise LLC" : "Blue Cedar GmbH",
    type: "org",
  };
  const employee = {
    key: split === "explore" ? "\nfull_name" : "\r\nemployee_name",
    value: person,
    type: "person",
  };
  const rows: PrecisionCase[] = [];
  const insert = (value: string, type?: string, detail?: Detail) => {
    const start = frame.indexOf("@");
    const slot = { start, end: start + value.length };
    let input = frame.replace("@", value);
    const gold: PrecisionCase["gold"] = type ? [{ ...slot, type }] : [];
    if (detail) {
      input += detail.key + '="';
      gold.push({
        start: input.length,
        end: input.length + detail.value.length,
        type: detail.type,
      });
      input += detail.value + '"';
    }
    const id = [split, layout, index, rows.length].join("/");
    rows.push({ id, format: String(layout), input, gold, controls: type ? [] : [slot] });
  };
  for (const label of [control, control.toUpperCase(), control.replace(" ", "  ")]) {
    insert(label);
    insert(label, undefined, employee);
    insert(label, undefined, firm);
    insert(label, "org", { ...firm, value: legal });
  }
  insert(legal, "org");
  if (index < names.length) {
    insert(person, "person");
    insert(person, "person", employee);
  }
  return rows;
};

export const widgetCases = (split: Split) => {
  const { frames, controls } = cases[split];
  return frames.flatMap((_, layout) =>
    controls.flatMap((_, index) => render(split, layout, index)),
  );
};
