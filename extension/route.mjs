const invalid = /[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/u;
const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i;
export function defaultRules() {
  return [
    { suffixes: "pdf,doc,docx,xls,xlsx,odt,txt", folder: "Documents" },
    { suffixes: "png,jpg,jpeg,webp,gif,avif", folder: "Images" },
    { suffixes: "zip,7z,tar.gz,rar", folder: "Archives" },
  ].map((r) => ({ ...r, host: "", contains: "", prefix: "" }));
}
function validPart(part) {
  return (
    part &&
    part.length <= 180 &&
    part === part.trim() &&
    !invalid.test(part) &&
    !reserved.test(part) &&
    !part.endsWith(".") &&
    part !== "."
  );
}
function host(value) {
  if (value === "") return "";
  if (/[\s\\/:?#@%]/.test(value)) throw Error("host");
  const canonical = new URL("https://" + value).hostname;
  // A saved host must pass the same length check after IDN conversion.
  if (canonical.length > 160) throw Error("host");
  return canonical;
}
export function validate(rules) {
  if (!Array.isArray(rules) || rules.length > 60) throw Error("rules");
  return rules.map((rule) => {
    const { suffixes, folder, contains, prefix } = rule;
    if (
      [suffixes, folder, rule.host, contains, prefix].some(
        (v) => typeof v !== "string" || v.length > 160,
      )
    )
      throw Error("rules");
    const extensions = suffixes.split(",").map((v) => v.trim().toLowerCase());
    if (!extensions.every((e) => /^[a-z0-9]+(?:\.[a-z0-9]+)*$/.test(e)))
      throw Error("suffixes");
    const parts = folder.split("/");
    if (!parts.every(validPart) || parts.length > 6 || folder.length > 100)
      throw Error("folder");
    if (invalid.test(prefix) || prefix.length > 36) throw Error("prefix");
    return {
      suffixes: extensions.join(","),
      host: host(rule.host.trim()),
      contains: contains.trim(),
      folder,
      prefix,
    };
  });
}
function decide(item, settings, trace) {
  if (settings?.enabled !== true || item.incognito || item.byExtensionId)
    return;
  try {
    const url = new URL(item.finalUrl || item.url);
    if (!["http:", "https:"].includes(url.protocol)) return;
    const name = item.filename;
    if (typeof name !== "string" || !validPart(name)) return;
    const lower = name.toLowerCase();
    let winner;
    for (const [index, rule] of validate(settings.rules).entries()) {
      if (rule.host && rule.host !== url.hostname) continue;
      if (!lower.includes(rule.contains.toLowerCase())) continue;
      if (
        !rule.suffixes
          .split(",")
          .some(
            (ext) => lower.endsWith("." + ext) && lower.length > ext.length + 1,
          )
      )
        continue;
      if (trace) {
        trace.push(index);
        if (trace.length > 1) continue;
      }
      const target = rule.prefix + name;
      if (!validPart(target) || rule.folder.length + target.length > 219)
        return;
      winner = {
        filename: rule.folder + "/" + target,
        conflictAction: "uniquify",
      };
      if (!trace) return winner;
    }
    return winner;
  } catch {
    return;
  }
}
export function route(item, settings) {
  return decide(item, settings);
}
export function previewRoute(item, rules) {
  const matches = [];
  const result = decide(item, { enabled: true, rules }, matches);
  return { result, matches };
}
