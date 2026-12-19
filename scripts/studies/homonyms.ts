import type { PrecisionCase } from "./precision.ts";

// Assign the exact same phrase either to a UI control or to a synthetic
// business trading under that name. No suffix or legal form gives it away.
const vocabulary = {
  explore: [
    "Open Table",
    "Open Projects",
    "Active Connections",
    "Download File",
    "Print Document",
    "Create List",
    "Save Template",
    "Show Report",
    "Save As",
    "Advanced Search",
    "Lock Screen",
    "Remote Desktop",
    "Control Group",
    "Health Check",
    "User Group",
    "Release Manager",
    "Job Queue",
    "Load Balancer",
    "Job Watcher",
    "Package Registry",
    "Customer Service",
    "System Administrator",
    "Maintenance Crew",
    "Command Palette",
    "Network Monitor",
    "Build Agent",
    "Queue Worker",
    "Support Desk",
    "Data Services",
    "Cache Manager",
    "Read Only",
    "Local Admin",
    "Data Export",
    "Open Archive",
    "Connection Reset",
    "Access Denied",
    "Desktop Settings",
    "Current Branch",
    "Video Frame",
    "Screen Reader",
  ],
  confirm: [
    "Open Window",
    "Read More",
    "Saved Searches",
    "Restore Backup",
    "Preview Sheet",
    "View List",
    "Edit Template",
    "Share Report",
    "Export As",
    "Global Search",
    "Home Screen",
    "Remote Access",
    "Access Group",
    "Security Check",
    "Resource Group",
    "Device Manager",
    "Task Queue",
    "Web Server",
    "File Watcher",
    "Container Registry",
    "Customer Support",
    "Network Administrator",
    "Support Team",
    "Quick Actions",
    "Traffic Monitor",
    "Backup Agent",
    "Media Worker",
    "Help Desk",
    "Cloud Storage",
    "Task Manager",
    "Safe Mode",
    "Remote User",
    "Data Import",
    "View History",
    "Service Unavailable",
    "Permission Denied",
    "User Settings",
    "New Branch",
    "Audio Player",
    "Image Viewer",
  ],
};

const layouts = {
  explore: [
    '{"$key":"$","retry":false}',
    'result=ok $key="$" ref=98',
    "$key: $\ncode: 200",
    "<$key>$</$key>",
    'id,$key,active\n42,"$",true',
    'Item($key: "$", state: :ok)',
    JSON.stringify({ log: JSON.stringify({ $key: "$", id: 8 }) }),
    "/edit?$key=$&mode=view",
  ],
  confirm: [
    '{"ok":true,"entry":{"$key":"$"}}',
    "ref=27 $key='$' seq=3",
    "Updated: yes\r\n$key: $\r\n",
    '<row $key="$" ref="3"/>',
    "seq;$key;counter\r\n8;$;12",
    "element($key='$', count=2)",
    JSON.stringify({ event: 'ref=9 $key="$" pending=false' }),
    "/review?n=42&$key=$",
  ],
};

const keys = {
  explore: {
    control: ["button", "action", "category"],
    party: ["company", "customer", "vendor"],
  },
  confirm: {
    control: ["menu", "caption", "label"],
    party: ["organization", "client", "supplier"],
  },
};

type Split = keyof typeof layouts;
const render = (layout: string, key: string, value: string) => {
  const pattern = layout.replaceAll("$key", key);
  const start = pattern.indexOf("$");
  const encoded = layout.startsWith("/") ? value.replaceAll(" ", "+") : value;
  return { input: pattern.replace("$", encoded), start, end: start + encoded.length };
};

export const homonymCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [layout, template] of layouts[split].entries()) {
    for (const [index, phrase] of vocabulary[split].entries()) {
      const styles = [
        phrase,
        phrase.toLowerCase(),
        phrase.toUpperCase(),
        phrase.replace(" ", "  "),
      ];
      for (const [style, value] of styles.entries()) {
        for (const [role, fields] of Object.entries(keys[split])) {
          for (const key of fields) {
            const id = [split, layout, index, style, key].join("/");
            const { input, start, end } = render(template, key, value);
            const party = role === "party";
            rows.push({
              id,
              format: key,
              input,
              gold: party ? [{ start, end, type: "org" }] : [],
              controls: party ? [] : [{ start, end }],
            });
          }
        }
      }
    }
  }
  return rows;
};
