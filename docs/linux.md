# Hosting on Linux and Steam Deck

## Get the app

1. Open the latest run of [Checks on main](https://github.com/brunoccst/couch-chaos/actions/workflows/checks.yml?query=branch%3Amain). You need to be signed in to GitHub.
2. Under **Artifacts**, download `couch-chaos-linux` and unzip it.

It holds two builds for 64-bit Intel and AMD computers. Use either one:

- `CouchChaos-<version>-linux-x64.AppImage` is a single file.
- `CouchChaos-<version>-linux-x64.tar.gz` is a folder to unpack.

## Linux computer

The AppImage, from the folder you unzipped it into:

```bash
chmod +x CouchChaos-*.AppImage
./CouchChaos-*.AppImage
```

If it says that FUSE is missing, install it (`sudo apt install libfuse2t64` on Ubuntu 24.04 or later) or use the archive instead:

```bash
tar -xzf CouchChaos-*-linux-x64.tar.gz
./CouchChaos-*-linux-x64/couch-chaos
```

Some distributions, including recent Ubuntu, stop the unpacked archive from starting and mention a sandbox. Use the AppImage there.

### Firewall

Many desktop distributions have no firewall turned on. If yours does, open the game's ports:

```bash
# Ubuntu and others with ufw
sudo ufw allow 8321:8325/tcp

# Fedora and others with firewalld
sudo firewall-cmd --permanent --add-port=8321-8325/tcp
sudo firewall-cmd --reload
```

## Steam Deck

1. Switch to Desktop Mode (**Steam** button, **Power**, **Switch to Desktop**).
2. Download and unzip the build as above. Move the AppImage to a folder where it will stay.
3. Right-click the AppImage, choose **Properties**, then **Permissions**, and allow it to run as a program.
4. In Steam, choose **Games**, **Add a Non-Steam Game to My Library**, **Browse**, and pick the AppImage. Set the file filter to all files if you do not see it.
5. Return to Gaming Mode and start it from your library.

Use the touchscreen, a trackpad or the controller. On a controller, the direction pad or stick moves between buttons, **A** chooses and **B** closes an open panel. This has not been tried on a real Steam Deck yet.

## Phones cannot connect

- Phones must be on the same Wi-Fi as the host, not on mobile data.
- Guest networks often stop devices from reaching each other. Use the main network or a hotspot.
- If the screen offers several network addresses, try another. Turn a VPN off.
