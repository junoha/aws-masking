import { Storage } from "@plasmohq/storage";
import { useStorage } from "@plasmohq/storage/hook";

import Switch from "~lib/components/Switch";

import "./index.css";

import clsx from "clsx";
import iconSrc from "data-url:../../assets/icon.png";
import { useCallback, useState } from "react";

import {
  CUSTOM_STRINGS_KEY,
  defaultSettings,
  SETTINGS_KEY,
  type Settings
} from "~lib/types";

// Custom strings may contain account names / federated users, so they stay in
// `local` (never synced to the browser account), unlike the built-in toggles.
const localStore = new Storage({ area: "local" });

function IndexPopup() {
  const [settings, setSettings] = useStorage<Settings>(
    SETTINGS_KEY,
    defaultSettings
  );
  const [customStrings, setCustomStrings] = useStorage<string[]>(
    { key: CUSTOM_STRINGS_KEY, instance: localStore },
    []
  );
  const [draft, setDraft] = useState("");

  const handleAddCustomString = useCallback(() => {
    setCustomStrings((prev = []) => {
      const value = draft.trim();
      if (value === "") return prev;
      // Case-insensitive de-dupe to match the content-script matcher.
      if (prev.some((s) => s.toLowerCase() === value.toLowerCase()))
        return prev;
      return [...prev, value];
    });
    setDraft("");
  }, [draft]);

  const handleRemoveCustomString = useCallback((index: number) => {
    setCustomStrings((prev = []) => prev.filter((_, i) => i !== index));
  }, []);

  const handleChangeEnabled = useCallback((checked: boolean) => {
    setSettings((prev) => ({
      ...defaultSettings,
      ...prev,
      disabled: !checked
    }));
  }, []);

  const handleChangeMaskInputs = useCallback((checked: boolean) => {
    setSettings((prev) => ({
      ...defaultSettings,
      ...prev,
      maskInputs: checked
    }));
  }, []);

  const handleChangeMaskAccountIds = useCallback((checked: boolean) => {
    setSettings((prev) => ({
      ...defaultSettings,
      ...prev,
      maskAccountIds: checked
    }));
  }, []);

  const handleChangeMaskArns = useCallback((checked: boolean) => {
    setSettings((prev) => ({ ...defaultSettings, ...prev, maskArns: checked }));
  }, []);

  const handleChangeMaskAccessKeyIds = useCallback((checked: boolean) => {
    setSettings((prev) => ({
      ...defaultSettings,
      ...prev,
      maskAccessKeyIds: checked
    }));
  }, []);

  const handleChangeMaskSecretAccessKeys = useCallback((checked: boolean) => {
    setSettings((prev) => ({
      ...defaultSettings,
      ...prev,
      maskSecretAccessKeys: checked
    }));
  }, []);

  return (
    <div className="bg-secondary text-white">
      <div className="px-4 py-2 flex items-center gap-2">
        <img className="object-contain" src={iconSrc} alt="" width={20} />
        <h1 className="text-base flex-grow whitespace-nowrap">AWS Masking</h1>
        <Switch checked={!settings.disabled} onChange={handleChangeEnabled} />
      </div>

      <hr />

      <div
        className={clsx("flex flex-col gap-4 px-4 py-4", {
          "opacity-50": settings.disabled
        })}>
        <Switch
          label="Mask Inputs"
          checked={settings.maskInputs}
          onChange={handleChangeMaskInputs}
        />
        <Switch
          label="Mask ARNs"
          checked={settings.maskArns}
          onChange={handleChangeMaskArns}
        />
        <Switch
          label="Mask Account IDs"
          checked={settings.maskAccountIds}
          onChange={handleChangeMaskAccountIds}
        />
        <Switch
          label="Mask Access Key IDs"
          checked={settings.maskAccessKeyIds}
          onChange={handleChangeMaskAccessKeyIds}
        />
        <Switch
          label="Mask Secret Access Keys"
          checked={settings.maskSecretAccessKeys}
          onChange={handleChangeMaskSecretAccessKeys}
        />

        <hr className="border-white/20" />

        <div className="flex flex-col gap-2">
          <span className="text-xs uppercase tracking-wide opacity-60">
            Custom strings
          </span>
          <div className="flex gap-1.5">
            <input
              className="min-w-0 flex-grow rounded border border-white/25 bg-white/10 px-2 py-1 text-sm text-white placeholder:text-white/40"
              placeholder="Add a string…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCustomString();
              }}
            />
            <button
              type="button"
              className="flex-none rounded bg-primary px-3 py-1 text-sm font-bold text-secondary"
              onClick={handleAddCustomString}>
              Add
            </button>
          </div>
          <ul className="flex flex-col gap-1.5">
            {(customStrings ?? []).map((str, i) => (
              <li
                key={`${str}-${i}`}
                className="flex items-center gap-2 rounded border border-white/15 bg-white/5 py-1 pl-2.5 pr-1.5">
                <span className="min-w-0 flex-grow break-all font-mono text-xs">
                  {str}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${str}`}
                  className="flex-none rounded bg-white/10 px-1.5 text-sm leading-none"
                  onClick={() => handleRemoveCustomString(i)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default IndexPopup;
