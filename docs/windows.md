# Hosting on Windows

## Get the app

1. Open the latest run of [Checks on main](https://github.com/brunoccst/couch-chaos/actions/workflows/checks.yml?query=branch%3Amain).
2. Under **Artifacts**, download `couch-chaos-windows` and unzip it.

It holds two files:

- `CouchChaos-Setup-<version>.exe` installs the app for your user.
- `CouchChaos-Portable-<version>.exe` runs without installing.

The app is not signed, so Windows SmartScreen warns on first start. Choose **More info**, then **Run anyway**.

## Let phones through the firewall

On first start, Windows asks whether to allow Couch Chaos. Allow it on **private networks**.

Your Wi-Fi must also count as a private network. To check:

```powershell
Get-NetConnectionProfile
```

If `NetworkCategory` says `Public` for your own home network, change it in an administrator PowerShell, using the `InterfaceAlias` shown above:

```powershell
Set-NetConnectionProfile -InterfaceAlias 'Wi-Fi' -NetworkCategory Private
```

If you dismissed the firewall question, add the rule yourself in an administrator PowerShell:

```powershell
New-NetFirewallRule -DisplayName 'Couch Chaos' -Direction Inbound -Protocol TCP -LocalPort 8321-8325 -Profile Private -Action Allow
```

If Windows created a blocking rule, remove it too, because blocking wins:

```powershell
Get-NetFirewallRule -DisplayName 'Couch Chaos*' | Where-Object Action -eq Block | Remove-NetFirewallRule
```

## Change the prompts

The first start writes the 50 prompts to a file you can edit. Close the game, then open it:

```powershell
notepad "$env:APPDATA\Couch Chaos\prompts.json"
```

Each prompt has an `id` and its text in `en`, `de` and `pt-BR`. If you give only one language, the others show that text. Delete the file to get the built-in prompts back.

Players who tap **Need an idea?** are offered ready-made answers. A prompt of yours can bring its own, one list for each language in the same order (12 is enough for eight players):

```json
{
  "en": "Name a cloud.",
  "ideas": { "en": ["Kevin", "Big Wet"], "de": ["Kevin", "Dicke Suppe"] }
}
```

Without `ideas`, players get general ones that fit most prompts. Built-in prompts that you leave unchanged keep theirs.

## Phones cannot connect

- Phones must be on the same Wi-Fi as the computer, not on mobile data.
- Guest networks often stop devices from reaching each other. Use the main network or a hotspot.
- If the screen offers several network addresses, try another. Turn a VPN off.
