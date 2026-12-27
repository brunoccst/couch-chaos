# Hosting on macOS

This build is for Macs with an Apple chip (M1 or later). It does not run on Intel Macs.

## Get the app

1. Open the latest run of [Checks on main](https://github.com/brunoccst/couch-chaos/actions/workflows/checks.yml?query=branch%3Amain). You need to be signed in to GitHub.
2. Under **Artifacts**, download `couch-chaos-mac` and unzip it.
3. Open the `.dmg` file and drag **Couch Chaos** to **Applications**.

## First start

The app has no Apple certificate, so macOS blocks it the first time.

1. Open **Couch Chaos** and close the warning.
2. Open **System Settings**, then **Privacy & Security**.
3. Scroll down and click **Open Anyway** next to Couch Chaos.

## Let phones through

If macOS asks whether Couch Chaos may accept incoming connections or find devices on your local network, allow it. If the firewall is on and you said no, open **System Settings**, **Network**, **Firewall**, **Options**, and allow incoming connections for Couch Chaos.

## Phones cannot connect

- Phones must be on the same Wi-Fi as the Mac, not on mobile data.
- Guest networks often stop devices from reaching each other. Use the main network or a hotspot.
- If the screen offers several network addresses, try another. Turn a VPN off.
