<h1 align="center">
<img src="./icon.png" width="32px" />
AWS Masking
</h1>

<p align="center">
Enhance your security by auto-hiding sensitive information on AWS Management Console.
</p>

<p align="center">
<img src="./demo.gif" />
</p>

# Installation

Add to your browser from Chrome Web Store.

- [AWS Masking](https://chromewebstore.google.com/detail/aws-masking/nblpfncgdloilgeicnnlihegobmhjifb)

# Custom strings

In addition to the built-in patterns (account IDs, ARNs, access key IDs, secret
access keys), you can register arbitrary strings to be masked. This is handy for
values that have no fixed format, such as the account name and federated user
(`<role>/<user>`) shown at the top right of the console.

Open the extension popup and add each string to the **Custom strings** list
(press × on a row to remove it). Any text node matching a registered string is
blurred on the console.

<p align="center">
<img src="./custom-strings.png" width="360px" />
</p>

Matching rules:

- **Case-insensitive.** `example-account@example.com` matches regardless of case.
- **Substring (partial) match.** `ExampleRole` matches inside `ExampleRole/example-user`.
- **Literal, not a regular expression.** Special characters such as `.`, `*`, `@`, `/` are treated as plain text, not regex syntax.
- Stored in `chrome.storage.local`, so custom strings are **not synced** across your browsers (the built-in toggles continue to use synced storage).

# Local install

To load a development build into Chrome from source:

1. Install the pinned toolchain. The repo pins Node 18.20.8 via [mise](https://mise.jdx.dev/) (`mise.toml`) and uses [pnpm](https://pnpm.io/).

   ```sh
   mise install
   pnpm install
   ```

2. Build the extension.

   ```sh
   pnpm build
   ```

3. Open `chrome://extensions` in Chrome and turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `build/chrome-mv3-prod` directory.

# LICENSE

[MIT](../LICENSE)
