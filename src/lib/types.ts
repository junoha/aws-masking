export type Settings = {
  disabled: boolean;
  maskInputs: boolean;
  maskAccountIds: boolean;
  maskArns: boolean;
  maskAccessKeyIds: boolean;
  maskSecretAccessKeys: boolean;
};

export const defaultSettings: Settings = {
  disabled: false,
  maskInputs: true,
  maskAccountIds: true,
  maskArns: true,
  maskAccessKeyIds: true,
  maskSecretAccessKeys: true
};

// Storage keys. Built-in toggles live in `sync` (synced to the browser
// account). Custom strings can be account names / federated users (internal and
// personal identifiers), so they are kept in `local` only — never synced.
export const SETTINGS_KEY = "AWS_MASKING_SETTINGS";
export const CUSTOM_STRINGS_KEY = "AWS_MASKING_CUSTOM_STRINGS";

// Runtime payload sent to content scripts: built-in toggles plus the custom
// string list assembled from the two storage areas.
export type AppliedSettings = Settings & {
  customStrings: string[];
};
