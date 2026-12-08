import { Storage } from "@plasmohq/storage";

import {
  CUSTOM_STRINGS_KEY,
  defaultSettings,
  SETTINGS_KEY,
  type AppliedSettings,
  type Settings
} from "~lib/types";

const AWS_TAB_URLS = [
  "https://*.console.aws.amazon.com/*",
  "https://*.awsapps.com/*",
  "https://*.signin.aws.amazon.com/*",
  "https://health.aws.amazon.com/*"
];

// Built-in toggles live in `sync`; custom strings in `local` (never synced).
const syncStorage = new Storage();
const localStorage = new Storage({ area: "local" });

const _getApplied = async (): Promise<AppliedSettings> => {
  const settings = await syncStorage.get<Settings>(SETTINGS_KEY);
  const customStrings =
    (await localStorage.get<string[]>(CUSTOM_STRINGS_KEY)) ?? [];
  return { ...defaultSettings, ...settings, customStrings };
};

const _broadcast = async () => {
  const settings = await _getApplied();
  chrome.tabs.query({ url: AWS_TAB_URLS }, (tabs) => {
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, { method: "UPDATE_SETTINGS", settings });
    }
  });
};

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    (areaName === "sync" && changes[SETTINGS_KEY]) ||
    (areaName === "local" && changes[CUSTOM_STRINGS_KEY])
  ) {
    _broadcast();
  }
  return true;
});

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.method === "GET_SETTINGS") {
    _getApplied().then((settings) => sendResponse(settings));
    return true;
  }
});
