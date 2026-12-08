import type { PlasmoCSConfig } from "plasmo";

import type { AppliedSettings } from "~lib/types";

export const config: PlasmoCSConfig = {
  matches: [
    "https://*.console.aws.amazon.com/*",
    "https://*.awsapps.com/*",
    "https://*.signin.aws.amazon.com/*",
    "https://health.aws.amazon.com/*"
  ],
  all_frames: true,
  run_at: "document_end",
  css: ["styles.css"]
};

export const annotatePatterns = {
  arn: [
    "arn:(aws[a-zA-Z-]*)?:([a-zA-Z0-9-\\.\\_]*):([a-zA-Z0-9-\\.\\_]*):(.*):(.*)"
  ],
  accountId: ["\\d{12}", "\\d{4}-\\d{4}-\\d{4}"],
  accessKeyId: ["(?:ASIA|AKIA|AROA|AIDA)([A-Z0-7]{16})"],
  secretAccessKey: ["[a-zA-Z0-9+/]{40}"]
} as const;

// User-registered literal strings to mask (e.g. account name, federated user).
// Matched as case-insensitive literal substrings, NOT as word-bounded patterns:
// these strings contain "@", "/", "." etc. where \b boundaries would fail.
let customStrings: string[] = [];

const _escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

chrome.runtime.sendMessage(
  { method: "GET_SETTINGS" },
  (settings: AppliedSettings) => {
    _applySettings(settings);
    _setupObserver();
  }
);

chrome.runtime.onMessage.addListener((message, _sender, _sendResponse) => {
  if (message.method === "UPDATE_SETTINGS") {
    const settings = message.settings as AppliedSettings;
    _applySettings(settings);
    // Re-scan existing content: a newly added custom string has no spans yet,
    // so on a static page (no DOM mutation) it would otherwise stay unmasked
    // until the next mutation. (Removing a string leaves its already-wrapped
    // spans in place until reload — over-masking, which is the safe direction.)
    _annotateTexts(document.body);
    _observeInputs(document.body);
  }
});

const _applySettings = (settings: AppliedSettings) => {
  document.body.dataset.aws_masking_disabled = settings.disabled.toString();
  document.body.dataset.aws_masking_inputs = settings.maskInputs.toString();
  document.body.dataset.aws_masking_account_ids =
    settings.maskAccountIds.toString();
  document.body.dataset.aws_masking_arns = settings.maskArns.toString();
  document.body.dataset.aws_masking_access_key_ids =
    settings.maskAccessKeyIds.toString();
  document.body.dataset.aws_masking_secret_access_keys =
    settings.maskSecretAccessKeys.toString();

  // Keep only non-empty trimmed strings; an empty regex would match zero-width
  // and loop forever in the exec() scan below.
  customStrings = (settings.customStrings ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  document.body.dataset.aws_masking_custom = (
    customStrings.length > 0
  ).toString();
};

// Build the data-attr -> RegExp[] mapping for one scan. Built-in patterns are
// word-bounded and case-sensitive; custom strings are literal, unbounded and
// case-insensitive.
const _buildMatchers = (): { dataAttr: string; regexes: () => RegExp[] }[] => [
  {
    dataAttr: "aws_masking_arn",
    regexes: () =>
      annotatePatterns.arn.map((p) => new RegExp(`\\b${p}\\b`, "g"))
  },
  {
    dataAttr: "aws_masking_account_id",
    regexes: () =>
      annotatePatterns.accountId.map((p) => new RegExp(`\\b${p}\\b`, "g"))
  },
  {
    dataAttr: "aws_masking_access_key_id",
    regexes: () =>
      annotatePatterns.accessKeyId.map((p) => new RegExp(`\\b${p}\\b`, "g"))
  },
  {
    dataAttr: "aws_masking_secret_access_key",
    regexes: () =>
      annotatePatterns.secretAccessKey.map((p) => new RegExp(`\\b${p}\\b`, "g"))
  },
  {
    dataAttr: "aws_masking_custom",
    regexes: () => customStrings.map((s) => new RegExp(_escapeRegExp(s), "gi"))
  }
];

let observer: MutationObserver;

const _setupObserver = () => {
  if (observer) observer.disconnect();

  const observeConfig: MutationObserverInit = {
    attributes: true,
    childList: true,
    subtree: true,
    characterData: true
  };

  observer = new MutationObserver(() => {
    observer.disconnect();

    _annotateTexts(document.body);
    _observeInputs(document.body);

    observer.observe(document.body, observeConfig);
  });

  _annotateTexts(document.body);
  _observeInputs(document.body);
  observer.observe(document.body, observeConfig);
};

const _annotateTexts = (node: Element) => {
  if (node.nodeType !== Node.TEXT_NODE) {
    // Skip hidden elements (JSON data containers, script/style, etc.)
    // Note: checkVisibility() also returns false for display:contents elements,
    // whose children are still visible, so we must not skip those.
    if (node instanceof HTMLElement && !node.checkVisibility()) {
      if (getComputedStyle(node).display !== "contents") return;
    }

    Array.from(node.childNodes).forEach((child: Element) =>
      _annotateTexts(child)
    );
  } else {
    const matchers = _buildMatchers().filter(
      ({ dataAttr }) => node.parentElement.dataset[dataAttr] !== "true"
    );

    const nodeVal = node.nodeValue;

    // Collect every match across all categories, then merge overlapping and
    // adjacent matches into covered segments and emit one span per segment.
    //
    // Earlier code shared one lastIdx across all regexes and broke after the
    // first matching category. Collecting all hits fixes that, but simply
    // dropping an overlapping hit leaks plain text two ways: (1) a partially
    // overlapping match's tail (e.g. "foobar"+"barbaz" over "foobarbaz") would
    // be sliced out as plain text; (2) a built-in and a custom hit covering the
    // same range would keep only the first category's data-attr, so if that
    // built-in's toggle is off the text shows in plain even though a custom
    // string matched. Merging into segments and tagging each span with EVERY
    // contributing data-attr avoids both: the whole matched union is wrapped,
    // and a segment blurs if ANY of its categories is enabled.
    type Hit = { start: number; end: number; dataAttr: string };
    const hits: Hit[] = [];
    for (const { dataAttr, regexes } of matchers) {
      for (const regexPattern of regexes()) {
        let match: RegExpExecArray;
        while ((match = regexPattern.exec(nodeVal))) {
          if (match[0].length === 0) {
            // Defensive: a zero-width match would not advance lastIndex.
            regexPattern.lastIndex++;
            continue;
          }
          hits.push({
            start: match.index,
            end: match.index + match[0].length,
            dataAttr
          });
        }
      }
    }
    if (hits.length === 0) return;

    hits.sort((a, b) => a.start - b.start || b.end - a.end);

    // Merge into contiguous covered segments (a new hit starting at or before
    // the current end extends it; sorted-by-start guarantees no gap inside).
    type Segment = { start: number; end: number; attrs: Set<string> };
    const segments: Segment[] = [];
    for (const hit of hits) {
      const seg = segments[segments.length - 1];
      if (seg && hit.start <= seg.end) {
        seg.end = Math.max(seg.end, hit.end);
        seg.attrs.add(hit.dataAttr);
      } else {
        segments.push({
          start: hit.start,
          end: hit.end,
          attrs: new Set([hit.dataAttr])
        });
      }
    }

    const fragment = document.createDocumentFragment();
    let lastIdx = 0;
    for (const seg of segments) {
      if (seg.start > lastIdx) {
        fragment.appendChild(
          document.createTextNode(nodeVal.slice(lastIdx, seg.start))
        );
      }
      const span = document.createElement("span");
      for (const attr of seg.attrs) span.dataset[attr] = "true";
      span.textContent = nodeVal.slice(seg.start, seg.end);
      fragment.appendChild(span);
      lastIdx = seg.end;
    }
    if (lastIdx < nodeVal.length) {
      fragment.appendChild(document.createTextNode(nodeVal.slice(lastIdx)));
    }
    node.parentNode.replaceChild(fragment, node);
  }
};

const _handleChangeInput = (e: Event) => {
  _annotateInput(e.target as HTMLInputElement);
};

const _annotateInput = (input: HTMLInputElement) => {
  const value = input.value;

  for (const { dataAttr, regexes } of _buildMatchers()) {
    const matched = regexes().some((regexPattern) => regexPattern.test(value));
    input.dataset[dataAttr] = matched.toString();
  }
};

const _observeInputs = (elem: Element) => {
  elem
    .querySelectorAll("input[type=text], input[type=search], textarea")
    .forEach((input: HTMLInputElement) => {
      input.removeEventListener("input", _handleChangeInput);
      input.addEventListener("input", _handleChangeInput);
      _annotateInput(input);
    });
};
