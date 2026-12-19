import type { PrecisionCase } from "./precision.ts";

// Synthetic display names with two whitespace-delimited components.
// Order is the order in the record, not a claim about naming conventions.
const examples = {
  devanagari: [
    "निधि शर्मा",
    "दीपक कुमार",
    "शिवानी त्रिपाठी",
    "प्रिया मिश्रा",
    "स्नेहा कुमारी",
    "अमित गुप्ता",
    "आदित्य वर्मा",
    "सुमन जोशी",
  ],
  bengali: ["রাহুল সেন", "রিমা দাস", "অরুণ সাহা", "সুমনা ঘোষ", "সৌম্য বসু", "মীনা পাল", "অমিত রায়", "রিনা মিত্র"],
  tamil: [
    "அருண் குமார்",
    "கலா ரவி",
    "பிரியா ராஜன்",
    "கவிதா பாலா",
    "திவ்யா மணி",
    "மலர் கண்ணன்",
    "அனிதா சந்திரன்",
    "மாலா செல்வம்",
  ],
  thai: [
    "ประภา สมบูรณ์",
    "วิชัย ใจดี",
    "มาลี มีสุข",
    "อรุณ สุขใจ",
    "กานดา แสงทอง",
    "นิชา ศรีสุข",
    "สมชาย ทองดี",
    "สุรีย์ แสนดี",
  ],
  arabic: [
    "محمد العتيبي",
    "مُحَمَّد حَسَن",
    "سامي طه",
    "سَارَة خَالِد",
    "مريم حسان",
    "أمين صالح",
    "رَنَا كَرِيم",
    "مُنَى سَعِيد",
  ],
  hebrew: [
    "איתמר כהן",
    "דָּנִי לֵוִי",
    "נועה לוי",
    "מִיכַל בָּר",
    "יונתן ברק",
    "עדי כהן",
    "שִׁירָה טַל",
    "רָמִי גּוֹלָן",
  ],
  han: [
    "陳 子涵",
    "王 小明",
    "小林 美月",
    "李 嘉琪",
    "田中 花子",
    "高橋 玲奈",
    "林 志豪",
    "張 雨欣",
  ],
  hangul: ["나연 김", "민수 박", "서연 이", "태희 윤", "지민 한", "서준 강", "유진 조", "현우 정"],
  georgian: [
    "შოთა თევზაძე",
    "ნინო მაისაძე",
    "ლიკა გელაძე",
    "გია ქავთარაძე",
    "გურამ ბერიძე",
    "თამარ ცისკაძე",
    "ანა წიკლაური",
    "ლაშა გიორგაძე",
  ],
  greek: [
    "Αριάδνη Ρήγα",
    "Ελένη Κώστα",
    "Άννα Σίμου",
    "Νίκος Λύρας",
    "Ιωάννα Πέτρου",
    "Δήμητρα Ράλλη",
    "Εύα Λάμπρου",
    "Ηλίας Μάνης",
  ],
  cyrillic: [
    "Марта Коваль",
    "Лілія Гай",
    "Надія Лісова",
    "Сергій Рудий",
    "Ірина Левчук",
    "Аліна Юрко",
    "Данило Гнатюк",
    "Марія Соловей",
  ],
  latin: [
    "Mỹ Nguyễn",
    "Zoë Mertens",
    "Özlem Güneş",
    "Sören Müller",
    "Ján Kováč",
    "Ruža Pešić",
    "Łucja Wójcik",
    "Lê Trần",
  ],
};

const dialogue = [
  "Thanks, @!",
  "Please ask @ about this.",
  "I spoke with @ yesterday.",
  "[11:05] @: ready.",
  "handoff pending (@)",
  "Waiting for @ to respond.",
];
const transfer = [
  "Thank you @.",
  "Could you tell @ to call?",
  "We talked to @ again.",
  "12:04:59 @: done.",
  "> @ replied.",
  "Did @ send the logs?",
];
const technical = ["const x = @.run();", 'test("@", validate);', "Status: @", 'button="@"'];
const gaps = ["\n", "\r\n\r\n[10:30:01] DEBUG retry=3, queue=west\r\n"];

const document = (id: string, full: string, mention: string, template: string) => {
  const [, script, , layout, , distance, order] = id.split("/");
  const personal = Number(layout) < dialogue.length;
  const field = 'full_name="' + full + '"';
  const phrase = template.replace("@", mention);
  const gap = gaps[Number(distance)]!;
  const before = order === "before";
  const input = before ? field + gap + phrase : phrase + gap + field;
  const offset = (before ? 0 : phrase.length + gap.length) + 'full_name="'.length;
  const start = (before ? field.length + gap.length : 0) + template.indexOf("@");
  const range = { start, end: start + mention.length };
  const gold = [{ start: offset, end: offset + full.length, type: "person" }];
  const controls = [];
  if (personal) gold.push({ ...range, type: "person" });
  else controls.push(range);
  gold.sort((a, b) => a.start - b.start);
  return { id, input, format: script!, gold, controls };
};

const group = (split: "explore" | "transfer", script: string, name: string, index: number) => {
  const rows: PrecisionCase[] = [];
  const templates = [...(split === "explore" ? dialogue : transfer), ...technical];
  for (const [layout, template] of templates.entries()) {
    for (const [part, word] of name.split(" ").entries()) {
      for (const gap of gaps.keys()) {
        for (const order of ["before", "after"]) {
          const id = [split, script, index, layout, part, gap, order].join("/");
          const full = name.normalize("NFC");
          // Include only distinct encodings. Identical NFC and NFD strings
          // must not quietly double a writing system's weight.
          for (const [form, mention] of [
            ["NFC", word.normalize("NFC")],
            ["NFD", word.normalize("NFD")],
          ] as const) {
            if (form === "NFD" && mention === word.normalize("NFC")) continue;
            rows.push(document(id + "/" + form, full, mention, template));
          }
        }
      }
    }
  }
  return rows;
};

export const scriptReferences = (split: "explore" | "transfer") =>
  Object.entries(examples).flatMap(([script, names]) => {
    const start = split === "explore" ? 0 : 4;
    return names
      .slice(start, start + 4)
      .flatMap((name, index) => group(split, script, name, index));
  });
