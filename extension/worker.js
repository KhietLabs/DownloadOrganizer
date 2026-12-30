import { route } from "./route.mjs";
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  let complete = false;
  const finish = (result) => {
    if (complete) return;
    complete = true;
    clearTimeout(deadline);
    if (result) suggest(result);
    else suggest();
  };
  const deadline = setTimeout(() => finish(), 1500);
  chrome.storage.local.get("settings").then(
    ({ settings }) => finish(route(item, settings)),
    () => finish(),
  );
  return true;
});
