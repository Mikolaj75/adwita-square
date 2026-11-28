/*
 * Adwita Square - GNOME Shell Extension
 * Square GTK theme and GNOME Shell styling based on Adwaita.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Background from 'resource:///org/gnome/shell/ui/background.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import * as BrowserTheme from './lib/browserTheme.js';
import * as IconThemeGenerator from './lib/iconThemeGenerator.js';
import * as ShellThemeGenerator from './lib/shellThemeGenerator.js';
import * as ThemeGenerator from './lib/themeGenerator.js';
import * as WallpaperManager from './lib/wallpaperManager.js';

import { DockBlurManager } from './shell/dockBlurManager.js';
import { DynamicPanelManager } from './shell/dynamicPanelManager.js';
import { IconShapeManager } from './shell/iconShapeManager.js';
import { LiveWallpaperManager, WALLPAPER_TRANSITION_DURATION } from './shell/liveWallpaperManager.js';
import { PanelBlurManager } from './shell/panelBlurManager.js';
import { PopupBlurManager } from './shell/popupBlurManager.js';
import { WindowBlurManager } from './shell/windowBlur.js';

const DOCK_EXTENSION_UUIDS = [
    'dash-to-dock@micxgx.gmail.com',
    'ubuntu-dock@ubuntu.com',
];

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export default class AdwitaSquareExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._interfaceSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
        this._bgSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });

        this._signals = [];
        this._isSyncingAccent = false;
        this._shellStylesheetFile = null;
        this._wallpaperTimerId = 0;
        this._syncAccentTimerId = 0;
        this._autoIconRegenTimerId = 0;
        this._isAutoRegeneratingIcons = false;
        this._pendingAutoIconRegen = false;
        this._origSwapBackgroundActor = null;

        this._liveWallpaperManager = new LiveWallpaperManager(this.path);
        this._panelBlurManager = new PanelBlurManager();
        this._dockBlurManager = new DockBlurManager();
        this._popupBlurManager = new PopupBlurManager();
        this._iconShapeManager = new IconShapeManager();
        this._blurManager = new WindowBlurManager(this._settings);
        this._dynamicPanelManager = new DynamicPanelManager(this._settings);

        this._installBackgroundTransitionOverride();

        if (this._settings.get_boolean('accent-color-automatic'))
            this._syncAccentFromWallpaper();
        else
            this._syncAccentFromSystem();

        if (this._settings.get_boolean('wallpaper-change-on-login'))
            this._rotateWallpaper();

        this._checkAndApplyCurrentWallpaper();
        this._setupWallpaperTimer();
        this._connectSettingsSignals();

        this._blurManager.enable();
        this._dynamicPanelManager.enable(this._panelBlurManager);
        this._applyTheme();
    }

    /**
     * Note on session-modes: 'unlock-dialog' is included so the square top panel,
     * lock screen blur, and accent styling remain consistent across lock/unlock
     * transitions. No keyboard event listeners are attached in unlock-dialog mode.
     */
    disable() {
        if (this._blurManager) {
            this._blurManager.disable();
            this._blurManager = null;
        }

        if (this._dynamicPanelManager) {
            this._dynamicPanelManager.disable();
            this._dynamicPanelManager = null;
        }

        this._resetPanelStyle();
        this._resetDockStyle();
        this._removeShellStylesheet();

        if (this._panelBlurManager) {
            this._panelBlurManager.destroy();
            this._panelBlurManager = null;
        }

        if (this._dockBlurManager) {
            this._dockBlurManager.destroy();
            this._dockBlurManager = null;
        }

        if (this._popupBlurManager) {
            this._popupBlurManager.destroy();
            this._popupBlurManager = null;
        }

        if (this._iconShapeManager) {
            this._iconShapeManager.disable();
            this._iconShapeManager = null;
        }

        ShellThemeGenerator.removeShellCss();

        for (const { obj, id } of this._signals)
            obj.disconnect(id);
        this._signals = [];

        if (this._origSwapBackgroundActor) {
            Background.BackgroundManager.prototype._swapBackgroundActor = this._origSwapBackgroundActor;
            this._origSwapBackgroundActor = null;
        }

        if (this._syncAccentTimerId) {
            GLib.Source.remove(this._syncAccentTimerId);
            this._syncAccentTimerId = 0;
        }

        if (this._autoIconRegenTimerId) {
            GLib.Source.remove(this._autoIconRegenTimerId);
            this._autoIconRegenTimerId = 0;
        }

        if (this._iconGenChunkTimerId) {
            GLib.Source.remove(this._iconGenChunkTimerId);
            this._iconGenChunkTimerId = 0;
        }

        if (this._wallpaperTimerId) {
            GLib.Source.remove(this._wallpaperTimerId);
            this._wallpaperTimerId = 0;
        }

        if (this._liveWallpaperManager) {
            this._liveWallpaperManager.stop(false);
            this._liveWallpaperManager = null;
        }

        this._settings = null;
        this._interfaceSettings = null;
        this._bgSettings = null;

        try {
            ThemeGenerator.removeAdwitaSquareCss();
        } catch (e) {
            console.error(`[${this.uuid}] Failed to remove CSS styles:`, e);
        }
    }

    _connectSignal(obj, signal, callback) {
        this._signals.push({ obj, id: obj.connect(signal, callback) });
    }

    _connectSettingsSignals() {
        this._connectSignal(this._settings, 'changed', (_settings, key) => {
            if (key === 'accent-color') {
                this._syncAccentToSystem();
                this._applyTheme();
                this._triggerAutoIconRegen();
            } else if (key === 'accent-color-automatic') {
                if (this._settings.get_boolean('accent-color-automatic'))
                    this._syncAccentFromWallpaper();
                else
                    this._syncAccentFromSystem();
                this._applyTheme();
            } else if (key === 'icon-palette-mode') {
                this._triggerAutoIconRegen();
            } else if (key === 'firefox-theme') {
                if (!this._settings.get_boolean('firefox-theme'))
                    BrowserTheme.removeFirefoxTheme();
            } else if (key === 'chromium-theme') {
                BrowserTheme.applyChromiumTheme(this._settings.get_boolean('chromium-theme'));
            } else if (key === 'wallpaper-interval' || key === 'wallpaper-folder') {
                this._setupWallpaperTimer();
            } else if (key === 'wallpaper-current-path') {
                this._checkAndApplyCurrentWallpaper();
            } else if (!key.startsWith('wallpaper-')) {
                this._applyTheme();
            }
        });

        this._connectSignal(this._bgSettings, 'changed::picture-uri', () => this._debounceSyncAccent());
        this._connectSignal(this._bgSettings, 'changed::picture-uri-dark', () => this._debounceSyncAccent());
        this._connectSignal(this._interfaceSettings, 'changed::gtk-theme', () => this._applyTheme());
        this._connectSignal(this._interfaceSettings, 'changed::accent-color', () => this._syncAccentFromSystem());
        this._connectSignal(this._interfaceSettings, 'changed::color-scheme', () => {
            const scheme = this._interfaceSettings.get_string('color-scheme');
            const newVariant = scheme === 'prefer-dark' ? 'dark' : 'light';
            if (this._settings.get_string('theme-variant') !== newVariant)
                this._settings.set_string('theme-variant', newVariant);
            if (this._settings.get_boolean('accent-color-automatic'))
                this._syncAccentFromWallpaper();
            this._applyTheme();
        });
    }

    _installBackgroundTransitionOverride() {
        if (!Background.BackgroundManager?.prototype?._swapBackgroundActor)
            return;

        this._origSwapBackgroundActor = Background.BackgroundManager.prototype._swapBackgroundActor;
        const extSettings = this._settings;
        Background.BackgroundManager.prototype._swapBackgroundActor = function () {
            const oldActor = this.backgroundActor;
            this.backgroundActor = this._newBackgroundActor;
            this._newBackgroundActor = null;
            this.emit('changed');

            if (!oldActor)
                return;

            if (Main.layoutManager.screenTransition?.visible) {
                oldActor.destroy();
                return;
            }

            if (extSettings.get_boolean('wallpaper-transition')) {
                oldActor.ease({
                    opacity: 0,
                    duration: WALLPAPER_TRANSITION_DURATION,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                    onComplete: () => oldActor.destroy(),
                });
            } else {
                oldActor.destroy();
            }
        };
    }

    _debounceSyncAccent() {
        if (this._syncAccentTimerId) {
            GLib.Source.remove(this._syncAccentTimerId);
            this._syncAccentTimerId = 0;
        }
        this._syncAccentTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
            this._syncAccentTimerId = 0;
            this._syncAccentFromWallpaper();
            return GLib.SOURCE_REMOVE;
        });
    }

    _syncAccentFromWallpaper() {
        if (!this._settings || this._isSyncingAccent)
            return;
        if (!this._settings.get_boolean('accent-color-automatic'))
            return;

        try {
            const isDark = (this._settings.get_string('theme-variant') || 'light') === 'dark';
            const autoColor = ThemeGenerator.extractAccentFromWallpaper(isDark);
            if (!autoColor || !ThemeGenerator.ACCENT_PRESETS[autoColor])
                return;

            const currentExtAccent = this._settings.get_string('accent-color');
            const currentSysAccent = this._interfaceSettings.get_string('accent-color');
            if (currentExtAccent === autoColor && currentSysAccent === autoColor)
                return;

            this._isSyncingAccent = true;
            this._settings.set_string('accent-color', autoColor);
            if (this._interfaceSettings.settings_schema.has_key('accent-color'))
                this._interfaceSettings.set_string('accent-color', autoColor);
            this._isSyncingAccent = false;

            this._applyTheme();
            this._triggerAutoIconRegen();
        } catch (e) {
            this._isSyncingAccent = false;
            console.warn(`[${this.uuid}] Error synchronizing accent color from wallpaper:`, e);
        }
    }

    _syncAccentFromSystem() {
        if (!this._settings || !this._interfaceSettings || this._isSyncingAccent)
            return;
        if (this._settings.get_boolean('accent-color-automatic'))
            return;
        if (!this._interfaceSettings.settings_schema.has_key('accent-color'))
            return;

        const sysAccent = this._interfaceSettings.get_string('accent-color');
        if (!sysAccent || !ThemeGenerator.ACCENT_PRESETS[sysAccent])
            return;

        if (this._settings.get_string('accent-color') !== sysAccent) {
            this._isSyncingAccent = true;
            this._settings.set_string('accent-color', sysAccent);
            this._isSyncingAccent = false;
            this._applyTheme();
            this._triggerAutoIconRegen();
        }
    }

    _syncAccentToSystem() {
        if (!this._settings || !this._interfaceSettings || this._isSyncingAccent)
            return;
        if (!this._interfaceSettings.settings_schema.has_key('accent-color'))
            return;

        const extAccent = this._settings.get_string('accent-color');
        if (!extAccent || !ThemeGenerator.ACCENT_PRESETS[extAccent])
            return;

        if (this._interfaceSettings.get_string('accent-color') !== extAccent) {
            this._isSyncingAccent = true;
            this._interfaceSettings.set_string('accent-color', extAccent);
            this._isSyncingAccent = false;
        }
    }

    _triggerAutoIconRegen() {
        if (!this._settings || !this._settings.get_boolean('icon-auto-regen'))
            return;

        const paletteMode = this._settings.get_string('icon-palette-mode') || 'accent';
        if (paletteMode !== 'accent')
            return;

        if (!GLib.file_test(IconThemeGenerator.getIconThemeDir(), GLib.FileTest.IS_DIR))
            return;

        if (this._isAutoRegeneratingIcons) {
            this._pendingAutoIconRegen = true;
            return;
        }

        if (this._autoIconRegenTimerId) {
            GLib.Source.remove(this._autoIconRegenTimerId);
            this._autoIconRegenTimerId = 0;
        }
        this._autoIconRegenTimerId = GLib.timeout_add(GLib.PRIORITY_LOW, 600, () => {
            this._autoIconRegenTimerId = 0;
            if (!this._settings || this._isAutoRegeneratingIcons) {
                this._pendingAutoIconRegen = Boolean(this._settings);
                return GLib.SOURCE_REMOVE;
            }

            this._isAutoRegeneratingIcons = true;
            try {
                const iconOpacity = this._settings.get_int('icon-opacity');
                this._iconGenChunkTimerId = IconThemeGenerator.generateFullIconThemeChunked(
                    {
                        cornerRadius: this._settings.get_int('icon-squircle-radius') || 24,
                        borderWidth: this._settings.get_int('icon-border-width') || 1,
                        opacity: iconOpacity > 0 ? (100 - iconOpacity) : 100,
                        innerScale: (this._settings.get_int('icon-shape-scale') || 80) / 100,
                        accentColor: this._settings.get_string('accent-color') || 'blue',
                        paletteMode: 'accent',
                    },
                    null,
                    () => {
                        this._iconGenChunkTimerId = 0;
                        this._isAutoRegeneratingIcons = false;
                        if (this._pendingAutoIconRegen && this._settings) {
                            this._pendingAutoIconRegen = false;
                            this._triggerAutoIconRegen();
                        }
                    }
                );
            } catch (e) {
                this._iconGenChunkTimerId = 0;
                this._isAutoRegeneratingIcons = false;
                console.warn(`[${this.uuid}] Failed to auto-regenerate icons:`, e);
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _readThemeConfig() {
        const s = this._settings;
        const cornerRadius = Math.max(0, s.get_int('corner-radius'));
        const iconBorderWidth = clamp(s.get_int('icon-border-width'), 0, 5);
        return {
            variant: s.get_string('theme-variant') || 'light',
            accentColor: s.get_string('accent-color') || 'blue',
            opacity: clamp(s.get_int('opacity'), 0, 100),
            accentStrength: Math.max(0, s.get_int('accent-strength')),
            blur: Math.max(0, s.get_int('blur')),
            dockOpacity: clamp(s.get_int('dock-opacity'), 0, 100),
            dockBlur: clamp(s.get_int('dock-blur'), 0, 50),
            iconOpacity: clamp(s.get_int('icon-opacity'), 0, 100),
            iconBlur: clamp(s.get_int('icon-blur'), 0, 50),
            cornerRadius,
            dockCornerRadius: clamp(s.get_int('dock-corner-radius'), 0, 35),
            buttonSize: clamp(s.get_int('button-size'), 20, 48),
            controlButtons: s.get_boolean('control-buttons'),
            forceIconShape: s.get_boolean('force-icon-shape'),
            iconBorderWidth,
            borderWidth: clamp(s.get_int('border-width'), 0, 5),
            iconShapeScale: clamp(s.get_int('icon-shape-scale'), 50, 90),
            iconShapeSize: clamp(s.get_int('icon-shape-size'), 40, 96),
            iconSquircleRadius: clamp(s.get_int('icon-squircle-radius'), 4, 36),
            iconPaletteMode: s.get_string('icon-palette-mode') || 'accent',
        };
    }

    _applyTheme() {
        if (!this._settings)
            return;

        if (!this._settings.get_boolean('enable-classic-style')) {
            ThemeGenerator.removeAdwitaSquareCss();
            this._resetPanelStyle();
            this._resetDockStyle();
            this._removeShellStylesheet();
            this._panelBlurManager.destroy();
            this._dockBlurManager.destroy();
            this._popupBlurManager.destroy();
            this._iconShapeManager.disable();
            ShellThemeGenerator.removeShellCss();
            if (this._blurManager) {
                this._blurManager.disable();
                this._blurManager = null;
            }
            return;
        }

        if (!this._blurManager) {
            this._blurManager = new WindowBlurManager(this._settings);
            this._blurManager.enable();
        }

        const cfg = this._readThemeConfig();

        if (cfg.controlButtons)
            ThemeGenerator.ensureWindowControlsEnabled();

        const css = ThemeGenerator.generateAdwitaSquareCss(cfg);
        const darkCss = ThemeGenerator.generateAdwitaSquareCss({ ...cfg, variant: 'dark' });

        try {
            ThemeGenerator.saveGtk4Css(css, darkCss);
        } catch (e) {
            console.warn(`[${this.uuid}] Skipped saving GTK CSS:`, e);
        }

        if (this._settings.get_boolean('firefox-theme')) {
            BrowserTheme.applyFirefoxTheme({
                variant: cfg.variant,
                accentColor: cfg.accentColor,
                cornerRadius: cfg.cornerRadius,
                buttonSize: cfg.buttonSize,
            });
        }

        const panelConfig = ShellThemeGenerator.getPanelConfig(cfg);
        this._dynamicPanelManager.setPanelBlurManager(this._panelBlurManager);
        this._dynamicPanelManager.updateConfig(panelConfig);
        this._applyDockStyle(panelConfig);

        const shellCss = ShellThemeGenerator.generateShellCss(cfg);
        const shellFile = ShellThemeGenerator.saveShellCss(shellCss);
        this._applyShellStylesheet(shellFile);

        this._panelBlurManager.apply(cfg.opacity > 0 ? cfg.blur : 0);
        this._dockBlurManager.apply(cfg.dockOpacity > 0 ? cfg.dockBlur : 0, cfg.dockOpacity);
        this._popupBlurManager.apply(cfg.blur, cfg.opacity);

        if (cfg.forceIconShape)
            this._iconShapeManager.enable(cfg.iconBlur, cfg.iconOpacity);
        else
            this._iconShapeManager.disable();
    }

    _applyShellStylesheet(newFile) {
        try {
            const theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
            if (this._shellStylesheetFile)
                theme.unload_stylesheet(this._shellStylesheetFile);
            this._shellStylesheetFile = newFile;
            theme.load_stylesheet(this._shellStylesheetFile);
        } catch (e) {
            console.error(`[${this.uuid}] Failed to load shell stylesheet:`, e);
        }
    }

    _removeShellStylesheet() {
        if (!this._shellStylesheetFile)
            return;

        try {
            const theme = St.ThemeContext.get_for_stage(global.stage).get_theme();
            theme.unload_stylesheet(this._shellStylesheetFile);
        } catch (e) {
            console.warn(`[${this.uuid}] Failed to unload shell stylesheet:`, e);
        }
        this._shellStylesheetFile = null;
    }

    _resetPanelStyle() {
        Main.panel.remove_style_class_name('adwita-square-panel-maximized-dark');
        Main.panel.remove_style_class_name('adwita-square-panel-maximized-light');
        Main.panel.set_style(null);
        const oldEffect = Main.panel.get_effect('adwita-square-panel-blur');
        if (oldEffect)
            Main.panel.remove_effect(oldEffect);
    }

    _applyDockStyle(panelConfig) {
        const dockRadius = panelConfig.dockCornerVal !== undefined
            ? panelConfig.dockCornerVal
            : panelConfig.cornerVal;
        const dockStyle =
            `background-color: ${panelConfig.dockBgColor} !important; ` +
            `border-radius: ${dockRadius}px !important; ` +
            `${panelConfig.dockBorderCss} ` +
            `box-shadow: ${panelConfig.dockShadow} !important;`;

        if (Main.overview.dash?._background)
            Main.overview.dash._background.set_style(dockStyle);

        for (const dock of this._dockBlurManager.findDocks()) {
            if (dock.targetActor && dock.targetActor !== Main.overview.dash?._background)
                dock.targetActor.set_style(dockStyle);
        }

        this._syncDashToDockSettings();
    }

    _resetDockStyle() {
        if (Main.overview.dash?._background)
            Main.overview.dash._background.set_style(null);

        if (this._dockBlurManager) {
            for (const dock of this._dockBlurManager.findDocks()) {
                if (dock.targetActor)
                    dock.targetActor.set_style(null);
            }
        }
    }

    _syncDashToDockSettings() {
        for (const uuid of DOCK_EXTENSION_UUIDS) {
            const ext = Main.extensionManager.lookup(uuid);
            const settings = ext?.stateObj?.getSettings ? ext.stateObj.getSettings() : null;
            if (settings && !settings.get_boolean('apply-custom-theme'))
                settings.set_boolean('apply-custom-theme', true);
        }
    }

    _setupWallpaperTimer() {
        if (this._wallpaperTimerId) {
            GLib.Source.remove(this._wallpaperTimerId);
            this._wallpaperTimerId = 0;
        }
        if (!this._settings)
            return;

        const interval = this._settings.get_int('wallpaper-interval');
        if (interval > 0) {
            this._wallpaperTimerId = GLib.timeout_add_seconds(
                GLib.PRIORITY_DEFAULT,
                interval * 60,
                () => {
                    this._rotateWallpaper();
                    return GLib.SOURCE_CONTINUE;
                }
            );
        }
    }

    _rotateWallpaper() {
        if (!this._settings)
            return;
        const folder = this._settings.get_string('wallpaper-folder');
        if (!folder)
            return;

        const isRandom = this._settings.get_boolean('wallpaper-random');
        const currentPath = this._settings.get_string('wallpaper-current-path');
        const next = WallpaperManager.getNextWallpaperPath(folder, currentPath, isRandom);
        if (next)
            WallpaperManager.applyWallpaper(next, this._settings, this._bgSettings);
    }

    _checkAndApplyCurrentWallpaper() {
        if (!this._settings || !this._liveWallpaperManager)
            return;

        const currentPath = this._settings.get_string('wallpaper-current-path');
        const useTransition = this._settings.get_boolean('wallpaper-transition');
        if (currentPath && WallpaperManager.isVideoFile(currentPath))
            this._liveWallpaperManager.start(currentPath, useTransition);
        else
            this._liveWallpaperManager.stop(useTransition);
    }
}
