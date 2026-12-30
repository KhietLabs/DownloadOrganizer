const invalid = /[\x00-\x1f\x7f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/u;
const reserved = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i;
const spoofedDoubleExt =
  /\.(?:pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|rtf|odt|png|jpg|jpeg|webp|gif|svg|mp3|mp4|zip|rar|7z)\.(?:exe|scr|bat|cmd|ps1|vbs|js|jse|wsf|hta|pif|com|msi)$/i;
export const BACKUP_LIMIT = 256 * 1024;

export function defaultRules() {
  return [
    {
      suffixes: "pdf,doc,docx,xls,xlsx,ppt,pptx,odt,txt,csv,md",
      folder: "Documents",
    },
    { suffixes: "png,jpg,jpeg,webp,gif,avif,svg", folder: "Images" },
    { suffixes: "zip,7z,tar.gz,tgz,rar", folder: "Archives" },
    { suffixes: "mp4,mkv,webm,mp3,wav,flac,m4a", folder: "Media" },
    { suffixes: "exe,msi,msix,dmg,deb,rpm,apk", folder: "Installers" },
  ].map((r) => ({ ...r, host: "", contains: "", prefix: "" }));
}

export function isSpoofedExecutable(filename) {
  return typeof filename === "string" && spoofedDoubleExt.test(filename.trim());
}

function validPart(part) {
  return Boolean(
    part &&
      part.length <= 180 &&
      part === part.trim() &&
      !invalid.test(part) &&
      !reserved.test(part) &&
      !part.endsWith(".") &&
      part !== ".",
  );
}

function host(value) {
  if (value === "") return "";
  if (/[\s\\/:?#@%]/.test(value)) throw Error("host");
  const canonical = new URL("https://" + value).hostname;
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

export function encodeRulesBackup(rules, quarantine = true) {
  const clean = validate(rules);
  return JSON.stringify(
    { version: 2, quarantine: quarantine !== false, rules: clean },
    null,
    2,
  );
}

export function decodeRulesBackup(text) {
  if (
    typeof text !== "string" ||
    new TextEncoder().encode(text).length > BACKUP_LIMIT
  )
    throw Error("large");
  const parsed = JSON.parse(text);
  if (
    !parsed ||
    typeof parsed !== "object" ||
    ![1, 2].includes(parsed.version) ||
    !Array.isArray(parsed.rules)
  )
    throw Error("invalid");
  return {
    quarantine: parsed.quarantine !== false,
    rules: validate(parsed.rules),
  };
}

function decide(item, settings, trace) {
  if (settings?.enabled !== true || item.incognito || item.byExtensionId)
    return;
  try {
    const url = new URL(item.finalUrl || item.url);
    if (!["http:", "https:"].includes(url.protocol)) return;
    const name = item.filename;
    if (typeof name !== "string" || !validPart(name)) return;

    if (settings.quarantine !== false && isSpoofedExecutable(name)) {
      const qTarget = "VERIFY-" + name;
      if (validPart(qTarget) && "Quarantine/".length + qTarget.length <= 219) {
        if (trace) trace.quarantined = true;
        return {
          filename: "Quarantine/" + qTarget,
          conflictAction: "uniquify",
        };
      }
    }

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
        trace.matches.push(index);
        if (trace.matches.length > 1) continue;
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

export function previewRoute(item, rules, quarantine = true) {
  const trace = { matches: [], quarantined: false };
  const result = decide(item, { enabled: true, quarantine, rules }, trace);
  return { result, matches: trace.matches, quarantined: trace.quarantined };
}
