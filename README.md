# Adwita Square

Square GTK theme and GNOME Shell extension based on Adwaita.

![Adwita Square](https://img.shields.io/badge/GNOME-45%20--%2051-blue)
![License](https://img.shields.io/badge/License-LGPL--2.1-green)

**Adwita Square** transforms GNOME Shell and GTK applications into a clean, modern, square aesthetic while preserving native Adwaita look and feel.

---

## ✨ Features

- **Square Window Controls & Buttons:** Clean square window control buttons (close, minimize, maximize) with optional vertical stacked controls.
- **Dynamic Top Panel:** Intelligent panel transparency and styling that dynamically adapts when windows are maximized.
- **Background Blur:** Hardware-accelerated background blur for the top panel, dock/dash, popovers, and app windows.
- **Unified Squircle Icon Generator:** Automatic generation of uniform, high-quality squircle app icons matching your accent color or adaptive palette.
- **Browser Theme Integration:** Cohesive styling for Firefox (`userChrome.css`) and Chromium/Chrome to match the square desktop motif.
- **Wallpaper Manager & Live Video Wallpaper:** Automatic rotation of desktop wallpapers, smooth transitions, and support for MP4/WebM animated live wallpapers.
- **Accent Color Selection:** Full integration with GNOME accent color presets and automatic dominant color extraction from your current wallpaper.

---

## 💻 Compatibility

- **GNOME Shell:** 45, 46, 47, 48, 49, 50, 51
- **Toolkits:** GTK 4, GTK 3, Libadwaita

---

## 🚀 Installation

### Option 1: Install from GitHub Releases (Recommended)

1. Download `adwita-square@g-mobile.eu.shell-extension.zip` from the [Releases](https://github.com/Mikolaj75/adwita-square/releases) page.

2. Install the package:
   ```bash
   gnome-extensions install --force adwita-square@g-mobile.eu.shell-extension.zip
   ```

3. Restart GNOME Shell (or log out and log back in on Wayland), then enable the extension:
   ```bash
   gnome-extensions enable adwita-square@g-mobile.eu
   ```

### Option 2: Manual Installation from Source

1. Clone or download this repository:
   ```bash
   git clone https://github.com/Mikolaj75/adwita-square.git ~/.local/share/gnome-shell/extensions/adwita-square@g-mobile.eu
   ```

2. Compile the GSettings schema:
   ```bash
   glib-compile-schemas ~/.local/share/gnome-shell/extensions/adwita-square@g-mobile.eu/schemas/
   ```

3. Restart GNOME Shell (or log out and log back in on Wayland).

4. Enable the extension:
   ```bash
   gnome-extensions enable adwita-square@g-mobile.eu
   ```

---

## ⚙️ Configuration

Open the extension settings via:
- **Extensions** (`gnome-extensions-app`) or **Extension Manager**
- Or directly via command line:
  ```bash
  gnome-extensions prefs adwita-square@g-mobile.eu
  ```

---

## ⚠️ Disclaimer

> [!WARNING]
> **Personal Use & Use at Your Own Risk**
>
> **Adwita Square** is created strictly for **personal use** and was developed with the assistance of **AI tools**.
>
> This extension modifies GNOME Shell runtime styles, GTK 3/4 user stylesheets (`~/.config/gtk-3.0/`, `~/.config/gtk-4.0/`), icon themes (`~/.icons/`), and optionally browser profile files (Firefox `userChrome.css` / Chromium `Preferences`).
>
> **Installing and using Adwita Square is entirely at your own risk.** The software is provided **"AS IS"**, without warranty of any kind, express or implied. **dev.g-mobile** assumes **no responsibility or liability** for any system instability, visual glitches, configuration changes, data loss, or any other direct or indirect damages resulting from the installation or use of this extension.

---

## 📄 License

This project is licensed under the GNU Lesser General Public License version 2.1 or later (**LGPL-2.1-or-later**). See the [LICENSE](LICENSE) file for details.

---

## ☕ Support

If you find this project useful and would like to support its development:

<a href="https://buycoffee.to/e.mikolaj" target="_blank">
  <img src="assets/buycoffee-button.svg" alt="Buy a coffee on buycoffee.to" height="42" />
</a>
