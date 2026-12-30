import {
  previewRoute,
  validate,
  defaultRules,
  encodeRulesBackup,
  decodeRulesBackup,
  BACKUP_LIMIT,
} from "./route.mjs";
const words = {
  enabled: ["Organize new downloads", "Sắp xếp tệp tải xuống mới"],
  quarantine: [
    "Malware Double-Extension Quarantine Shield",
    "Lá chắn cô lập tệp thực thi giả dạng hai đuôi",
  ],
  quarantineSub: [
    "Automatically isolates disguised executables (e.g. invoice.pdf.exe, photo.jpg.scr) into Quarantine/VERIFY-* before normal rules run.",
    "Tự động cô lập tệp thực thi ngụy trang (như invoice.pdf.exe, photo.jpg.scr) vào Quarantine/VERIFY-* trước khi chạy quy tắc thường.",
  ],
  quickTest: ["Test scenario:", "Thử kịch bản:"],
  help: [
    "The first matching rule wins. Use subfolders inside Downloads. The browser keeps both files on a name collision. Save to apply your changes.",
    "Áp dụng quy tắc đầu tiên khớp với tệp. Dùng thư mục con trong Tải xuống. Trình duyệt giữ cả hai tệp nếu trùng tên. Nhấn Lưu để áp dụng.",
  ],
  preview: ["Preview rules before saving", "Xem trước quy tắc trước khi lưu"],
  sample: ["Filename", "Tên tệp"],
  address: ["Final download URL", "URL tải xuống cuối cùng"],
  rules: ["Routing rules", "Quy tắc phân loại"],
  suffixes: ["File extensions", "Đuôi tệp"],
  host: ["Exact host", "Tên máy chủ"],
  contains: ["Name contains", "Tên có chứa"],
  folder: ["Subfolder", "Thư mục con"],
  prefix: ["Name prefix", "Tiền tố tên tệp"],
  up: ["Move up", "Lên"],
  down: ["Move down", "Xuống"],
  remove: ["Remove", "Xóa"],
  add: ["Add rule", "Thêm quy tắc"],
  reset: ["Restore defaults", "Đặt lại mặc định"],
  exportJson: ["Export JSON", "Xuất JSON"],
  importJson: ["Import JSON", "Nhập JSON"],
  save: ["Save", "Lưu"],
  unchanged: ["Use browser defaults", "Dùng mặc định của trình duyệt"],
  saved: ["Changes saved", "Đã lưu thay đổi"],
  imported: ["Imported rules — click Save to apply", "Đã nạp quy tắc — nhấn Lưu để áp dụng"],
  quarantinedNote: [
    "Security guard · Disguised double-extension executable isolated in Quarantine/",
    "Cảnh báo bảo mật · Tệp thực thi giả dạng hai đuôi được cô lập vào Quarantine/",
  ],
  invalid: [
    "Check the extensions, exact host and relative folder for each rule.",
    "Kiểm tra đuôi tệp, máy chủ và thư mục tương đối của từng quy tắc.",
  ],
  failed: ["Settings could not be saved.", "Không lưu được cài đặt."],
  conflict: [
    "Settings changed in another tab. Reload before saving.",
    "Cài đặt đã đổi ở thẻ khác. Tải lại trang trước khi lưu.",
  ],
  optional: ["Optional", "Tùy chọn"],
  dirty: ["Unsaved changes", "Thay đổi chưa lưu"],
  winner: ["First matching rule", "Quy tắc khớp đầu tiên"],
  skipped: ["Also matched but skipped", "Cũng khớp nhưng bị bỏ qua"],
  inactive: [
    "Preview only. Organization is off.",
    "Chỉ xem trước. Tính năng sắp xếp đang tắt.",
  ],
  unsafe: [
    "The proposed path is invalid or too long.",
    "Đường dẫn dự kiến không hợp lệ hoặc quá dài.",
  ],
  unavailable: [
    "Cannot load preferences. Reload before editing.",
    "Không tải được cài đặt. Hãy tải lại trước khi sửa.",
  ],
};
const $ = (id) => document.getElementById(id);
const t = (key) => words[key][$("lang").value === "vi" ? 1 : 0];
const keys = ["suffixes", "host", "contains", "folder", "prefix"];
let editNumber = 0;
let rules = [],
  revision;
function preview() {
  $("match").textContent = "";
  $("rules").querySelector("[data-winner]")?.removeAttribute("data-winner");
  try {
    const draft = validate(rules);
    const { result, matches, quarantined } = previewRoute(
      { filename: $("sample").value, url: $("address").value },
      draft,
      $("quarantine").checked,
    );
    $("result").textContent = result?.filename || t("unchanged");
    if ($("simBox")) $("simBox").dataset.quarantine = String(Boolean(quarantined));
    const notes = [];
    if (!$("enabled").checked) notes.push(t("inactive"));
    if (quarantined) {
      notes.push(t("quarantinedNote"));
    } else if (result) {
      $("rules").children[matches[0]]?.setAttribute("data-winner", "");
      notes.push(t("winner") + " #" + (matches[0] + 1));
      if (matches.length > 1)
        notes.push(
          t("skipped") +
            " " +
            matches
              .slice(1)
              .map((i) => "#" + (i + 1))
              .join(", "),
        );
    } else if (matches.length) notes.push(t("unsafe"));
    $("match").textContent = notes.join(" · ");
  } catch {
    $("result").textContent = t("invalid");
  }
}
function dirty() {
  editNumber++;
  $("notice").textContent = t("dirty");
  preview();
}
function render() {
  document.documentElement.lang = $("lang").value;
  document
    .querySelectorAll("[data-i]")
    .forEach((n) => (n.textContent = t(n.dataset.i)));
  $("rules").replaceChildren(
    ...rules.map((rule, index) => {
      const li = document.createElement("li"),
        fields = document.createElement("div"),
        buttons = document.createElement("div");
      fields.className = "inputs";
      buttons.className = "buttons";
      for (const key of keys) {
        const label = document.createElement("label"),
          input = document.createElement("input");
        input.name = key;
        input.value = rule[key];
        input.maxLength = 160;
        input.required = ["folder", "suffixes"].includes(key);
        if (!input.required) input.placeholder = t("optional");
        input.oninput = () => {
          rule[key] = input.value;
          dirty();
        };
        label.append(t(key), input);
        fields.append(label);
      }
      for (const key of ["up", "down", "remove"]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = t(key);
        b.disabled =
          (key === "up" && index === 0) ||
          (key === "down" && index === rules.length - 1);
        b.onclick = () => {
          const next =
            key === "remove"
              ? Math.min(index, rules.length - 2)
              : index + (key === "up" ? -1 : 1);
          rules.splice(index, 1);
          if (key !== "remove") rules.splice(next, 0, rule);
          render();
          dirty();
          const row = $("rules").children[next];
          const action =
            row?.querySelectorAll("button")[
              key === "up" ? 0 : key === "down" ? 1 : 2
            ];
          (action && !action.disabled
            ? action
            : (row?.querySelector("input") ?? $("add"))
          ).focus();
        };
        buttons.append(b);
      }
      li.append(fields, buttons);
      return li;
    }),
  );
  $("add").disabled = rules.length >= 60;
  preview();
}
$("lang").onchange = () => {
  render();
  dirty();
};
$("enabled").onchange = dirty;
$("quarantine").onchange = dirty;
$("address").oninput = $("sample").oninput = preview;
document.querySelectorAll("[data-fn]").forEach((chip) => {
  chip.onclick = () => {
    $("sample").value = chip.dataset.fn;
    $("address").value = chip.dataset.url;
    preview();
  };
});
$("add").onclick = () => {
  rules.push({ suffixes: "", host: "", contains: "", folder: "", prefix: "" });
  render();
  dirty();
  $("rules").lastChild.querySelector("input").focus();
};
$("reset").onclick = () => {
  rules = defaultRules();
  $("enabled").checked = false;
  $("quarantine").checked = true;
  render();
  dirty();
};
$("exportBtn").onclick = () => {
  try {
    const json = encodeRulesBackup(rules, $("quarantine").checked);
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "downloadorganizer-rules.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  } catch {
    $("notice").textContent = t("invalid");
  }
};
$("importBtn").onclick = () => $("importFile").click();
$("importFile").onchange = async () => {
  const f = $("importFile").files?.[0];
  $("importFile").value = "";
  if (!f) return;
  try {
    if (f.size > BACKUP_LIMIT) throw Error("large");
    const parsed = decodeRulesBackup(await f.text());
    rules = parsed.rules;
    $("quarantine").checked = parsed.quarantine;
    render();
    dirty();
    $("notice").textContent = t("imported");
  } catch {
    $("notice").textContent = t("invalid");
  }
};
$("editor").onsubmit = async (e) => {
  e.preventDefault();
  let normalized;
  try {
    normalized = validate(rules);
  } catch {
    $("notice").textContent = t("invalid");
    return;
  }
  const settings = {
    enabled: $("enabled").checked,
    quarantine: $("quarantine").checked,
    lang: $("lang").value,
    rules: normalized,
    revision: crypto.randomUUID(),
  };
  const expected = revision;
  const submitted = editNumber;
  try {
    await navigator.locks.request("download-organizer.settings", async () => {
      const stored = await chrome.storage.local.get("settings");
      if (stored.settings?.revision !== expected) {
        $("notice").textContent = t("conflict");
        return;
      }
      await chrome.storage.local.set({ settings });
      revision = settings.revision;
      $("notice").textContent = t(submitted === editNumber ? "saved" : "dirty");
    });
  } catch {
    $("notice").textContent = t("failed");
  }
};
let settings,
  unavailable = false;
$("editor").inert = true;
$("enabled").disabled = $("quarantine").disabled = $("lang").disabled = true;
try {
  ({ settings } = await chrome.storage.local.get("settings"));
} catch {
  unavailable = true;
}
revision = settings?.revision;
$("lang").value =
  settings?.lang === "vi" || (!settings && navigator.language.startsWith("vi"))
    ? "vi"
    : "en";
$("enabled").checked = settings?.enabled === true;
$("quarantine").checked = settings?.quarantine !== false;
try {
  rules = validate(settings?.rules ?? defaultRules());
} catch {
  rules = defaultRules();
  $("enabled").checked = false;
  $("notice").textContent = t("invalid");
}
render();
$("editor").inert = false;
if (unavailable) {
  $("notice").textContent = t("unavailable");
  document
    .querySelectorAll("button, input, select")
    .forEach((el) => (el.disabled = true));
} else {
  $("enabled").disabled = $("quarantine").disabled = $("lang").disabled = false;
}
