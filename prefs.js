/*
 * Adwita Square - Preferences Entry Point
 * Square GTK theme and GNOME Shell styling based on Adwaita.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import * as BrowserTheme from './lib/browserTheme.js';
import * as IconThemeGenerator from './lib/iconThemeGenerator.js';
import * as ShellThemeGenerator from './lib/shellThemeGenerator.js';
import * as ThemeGenerator from './lib/themeGenerator.js';

import { buildDockTab } from './prefs/dockTab.js';
import { buildGeneralTab } from './prefs/generalTab.js';
import { buildIconsTab } from './prefs/iconsTab.js';
import { buildPreviewPanel } from './prefs/previewPanel.js';
import {
    buildPrefsCss,
    clamp,
    createIconButton,
    createWrappedLabel,
    wrapInScrolledWindow,
} from './prefs/uiHelpers.js';
import { buildWallpaperTab } from './prefs/wallpaperTab.js';
import { buildWindowsTab } from './prefs/windowsTab.js';

function createInitialState(settings, interfaceSettings) {
    const variant = settings.get_string('theme-variant') || 'light';
    const autoAccent = settings.get_boolean('accent-color-automatic');

    let accent = 'blue';
    if (autoAccent) {
        const autoColor = ThemeGenerator.extractAccentFromWallpaper(variant === 'dark');
        if (autoColor && ThemeGenerator.ACCENT_PRESETS[autoColor])
            accent = autoColor;
    } else if (interfaceSettings?.settings_schema.has_key('accent-color')) {
        const sysAccent = interfaceSettings.get_string('accent-color');
        accent = ThemeGenerator.ACCENT_PRESETS[sysAccent]
            ? sysAccent
            : (settings.get_string('accent-color') || 'blue');
    } else {
        accent = settings.get_string('accent-color') || 'blue';
    }

    const cornerRadius = Math.max(0, settings.get_int('corner-radius'));
    const iconBorderWidth = clamp(settings.get_int('icon-border-width'), 0, 5);

    return {
        variant,
        autoAccent,
        accent,
        opacity: clamp(settings.get_int('opacity'), 0, 100),
        accentStrength: Math.max(0, settings.get_int('accent-strength')),
        blur: Math.max(0, settings.get_int('blur')),
        cornerRadius,
        buttonSize: clamp(settings.get_int('button-size'), 20, 48),
        controlButtons: settings.get_boolean('control-buttons'),
        dynamicPanelMaximized: settings.get_boolean('dynamic-panel-maximized'),
        firefoxTheme: settings.get_boolean('firefox-theme'),
        chromiumTheme: settings.get_boolean('chromium-theme'),
        forceIconShape: settings.get_boolean('force-icon-shape'),
        iconShapeScale: clamp(settings.get_int('icon-shape-scale'), 50, 90),
        iconShapeSize: clamp(settings.get_int('icon-shape-size'), 40, 96),
        iconBorderWidth,
        borderWidth: clamp(settings.get_int('border-width'), 0, 5),
        dockOpacity: clamp(settings.get_int('dock-opacity'), 0, 100),
        dockBlur: clamp(settings.get_int('dock-blur'), 0, 50),
        dockCornerRadius: clamp(settings.get_int('dock-corner-radius'), 0, 35),
        iconOpacity: clamp(settings.get_int('icon-opacity'), 0, 100),
        iconBlur: 0,
        iconSquircleRadius: clamp(settings.get_int('icon-squircle-radius'), 4, 36),
        iconPaletteMode: settings.get_string('icon-palette-mode') || 'accent',
        iconAutoRegen: settings.get_boolean('icon-auto-regen'),
    };
}

export default class AdwitaSquarePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const interfaceSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
        const bgSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });

        const versionStr = this.metadata['version-name']
            ? `v${this.metadata['version-name']}`
            : `v${this.metadata.version ?? '1.0.0'}`;
        window.set_title(`Adwita Square (${versionStr})`);
        window.set_default_size(1140, 840);

        const state = createInitialState(settings, interfaceSettings);
        const destroyCallbacks = [];
        let liveSyncTimerId = 0;
        let previewIdleId = 0;
        let previewPanel = null;

        const saveLiveSettings = () => {
            settings.set_boolean('accent-color-automatic', state.autoAccent);
            settings.set_string('accent-color', state.accent);
            settings.set_int('accent-strength', state.accentStrength);
            settings.set_int('opacity', state.opacity);
            settings.set_int('blur', state.blur);
            settings.set_int('dock-opacity', state.dockOpacity);
            settings.set_int('dock-blur', state.dockBlur);
            settings.set_int('dock-corner-radius', state.dockCornerRadius);
            settings.set_int('icon-opacity', state.iconOpacity);
            settings.set_int('icon-blur', state.iconBlur);
            settings.set_boolean('force-icon-shape', state.forceIconShape);
            settings.set_int('icon-border-width', state.iconBorderWidth);
            settings.set_int('border-width', state.borderWidth);
            settings.set_int('icon-shape-scale', state.iconShapeScale);
            settings.set_int('icon-shape-size', state.iconShapeSize);
            settings.set_int('icon-squircle-radius', state.iconSquircleRadius);
            settings.set_string('icon-palette-mode', state.iconPaletteMode);
            settings.set_boolean('icon-auto-regen', state.iconAutoRegen);
            settings.set_boolean('dynamic-panel-maximized', state.dynamicPanelMaximized);

            if (interfaceSettings.settings_schema.has_key('accent-color'))
                interfaceSettings.set_string('accent-color', state.accent);

            const shellCss = ShellThemeGenerator.generateShellCss({
                ...state,
                accentColor: state.accent,
            });
            ShellThemeGenerator.saveShellCss(shellCss);
        };

        const syncLiveSettingsNow = () => {
            if (liveSyncTimerId) {
                GLib.Source.remove(liveSyncTimerId);
                liveSyncTimerId = 0;
            }
            saveLiveSettings();
        };

        const scheduleLiveSettingsSync = () => {
            if (liveSyncTimerId) {
                GLib.Source.remove(liveSyncTimerId);
                liveSyncTimerId = 0;
            }
            liveSyncTimerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
                liveSyncTimerId = 0;
                saveLiveSettings();
                return GLib.SOURCE_REMOVE;
            });
        };

        const updatePreview = () => {
            if (previewIdleId) {
                GLib.Source.remove(previewIdleId);
                previewIdleId = 0;
            }
            previewIdleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                previewIdleId = 0;
                if (previewPanel)
                    previewPanel.render();
                return GLib.SOURCE_REMOVE;
            });
        };

        const applyAndSaveConfig = () => {
            try {
                saveLiveSettings();
                settings.set_string('theme-variant', state.variant);
                settings.set_int('corner-radius', state.cornerRadius);
                settings.set_int('button-size', state.buttonSize);
                settings.set_boolean('control-buttons', state.controlButtons);
                settings.set_boolean('enable-classic-style', true);

                interfaceSettings.set_string(
                    'color-scheme',
                    state.variant === 'dark' ? 'prefer-dark' : 'default'
                );

                if (GLib.file_test(IconThemeGenerator.getIconThemeDir(), GLib.FileTest.IS_DIR))
                    IconThemeGenerator.applyIconTheme();

                if (state.controlButtons)
                    ThemeGenerator.ensureWindowControlsEnabled();

                const themeOpts = {
                    variant: state.variant,
                    accentColor: state.accent,
                    opacity: state.opacity,
                    accentStrength: state.accentStrength,
                    blur: state.blur,
                    cornerRadius: state.cornerRadius,
                    buttonSize: state.buttonSize,
                    controlButtons: state.controlButtons,
                };
                const css = ThemeGenerator.generateAdwitaSquareCss(themeOpts);
                const darkCss = ThemeGenerator.generateAdwitaSquareCss({ ...themeOpts, variant: 'dark' });
                ThemeGenerator.saveGtk4Css(css, darkCss);

                if (state.firefoxTheme) {
                    BrowserTheme.applyFirefoxTheme({
                        variant: state.variant,
                        accentColor: state.accent,
                        cornerRadius: state.cornerRadius,
                        buttonSize: state.buttonSize,
                    });
                }
            } catch (e) {
                console.error('[adwita-square] Error saving settings:', e);
            }
        };

        const ctx = {
            state,
            settings,
            interfaceSettings,
            bgSettings,
            window,
            syncLiveSettingsNow,
            scheduleLiveSettingsSync,
            updatePreview,
            onDestroy: fn => destroyCallbacks.push(fn),
        };

        // Shared CSS provider for preferences UI
        const prefsStyleProvider = new Gtk.CssProvider();
        prefsStyleProvider.load_from_string(buildPrefsCss(ThemeGenerator.ACCENT_PRESETS));
        const display = Gdk.Display.get_default();
        if (display) {
            Gtk.StyleContext.add_provider_for_display(
                display,
                prefsStyleProvider,
                Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1
            );
            ctx.onDestroy(() => Gtk.StyleContext.remove_provider_for_display(display, prefsStyleProvider));
        }

        // Main layout
        const page = new Adw.PreferencesPage({
            title: 'Configuration & Preview',
            icon_name: 'preferences-desktop-theme-symbolic',
        });
        window.add(page);

        const group = new Adw.PreferencesGroup();
        page.add(group);

        const columnsBox = new Gtk.Box({
            orientation: Gtk.Orientation.HORIZONTAL,
            spacing: 16,
            hexpand: true,
            vexpand: true,
            margin_top: 2,
            margin_bottom: 2,
        });
        group.add(columnsBox);

        const leftColumnBox = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 8,
            hexpand: true,
            vexpand: true,
            margin_end: 8,
        });
        columnsBox.append(leftColumnBox);

        const notebook = new Gtk.Notebook({
            hexpand: true,
            vexpand: true,
            show_border: false,
            margin_start: 2,
            margin_end: 2,
            margin_bottom: 4,
        });
        leftColumnBox.append(notebook);

        const wallpaperTab = buildWallpaperTab(ctx);
        notebook.append_page(wrapInScrolledWindow(buildGeneralTab(ctx)), new Gtk.Label({ label: 'General', can_focus: false }));
        notebook.append_page(wrapInScrolledWindow(buildWindowsTab(ctx)), new Gtk.Label({ label: 'Windows', can_focus: false }));
        notebook.append_page(wrapInScrolledWindow(buildDockTab(ctx)), new Gtk.Label({ label: 'Dock', can_focus: false }));
        notebook.append_page(wrapInScrolledWindow(buildIconsTab(ctx)), new Gtk.Label({ label: 'Icons', can_focus: false }));
        notebook.append_page(wrapInScrolledWindow(wallpaperTab.widget), new Gtk.Label({ label: 'Wallpaper', can_focus: false }));

        notebook.connect('switch-page', (_nb, _pageWidget, pageNum) => {
            if (pageNum === 4)
                wallpaperTab.onTabActivated();
        });

        leftColumnBox.append(this._buildActionBar(window, settings, applyAndSaveConfig));

        previewPanel = buildPreviewPanel(ctx);
        columnsBox.append(previewPanel.widget);

        window.connect('destroy', () => {
            if (previewIdleId) {
                GLib.Source.remove(previewIdleId);
                previewIdleId = 0;
            }
            if (liveSyncTimerId) {
                GLib.Source.remove(liveSyncTimerId);
                liveSyncTimerId = 0;
            }
            for (const fn of destroyCallbacks)
                fn();
        });

        updatePreview();
    }

    _buildActionBar(window, settings, applyAndSaveConfig) {
        const actionBox = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 10,
            margin_top: 8,
            margin_start: 6,
            margin_end: 6,
        });

        const saveBtn = createIconButton({
            iconName: 'document-save-symbolic',
            label: 'Save and Apply Adwaita Style',
            cssClasses: ['suggested-action'],
            height: 44,
        });
        saveBtn.set_halign(Gtk.Align.FILL);
        saveBtn.connect('clicked', () => {
            applyAndSaveConfig();
            window.add_toast(new Adw.Toast({
                title: 'Styles and theme saved. Log out and back in to apply across all applications.',
                timeout: 6,
            }));
        });

        const secondaryBtnsBox = new Gtk.Box({
            orientation: Gtk.Orientation.HORIZONTAL,
            spacing: 8,
            homogeneous: true,
            halign: Gtk.Align.FILL,
        });

        const restoreBtn = createIconButton({
            iconName: 'edit-undo-symbolic',
            label: 'Restore Adwaita',
            cssClasses: ['destructive-action'],
            tooltipText: 'Remove custom CSS and restore default GNOME Adwaita style',
            height: 38,
        });
        restoreBtn.set_halign(Gtk.Align.FILL);
        restoreBtn.connect('clicked', () => {
            settings.set_boolean('enable-classic-style', false);
            ThemeGenerator.removeAdwitaSquareCss();
            window.add_toast(new Adw.Toast({
                title: 'Restored original Adwaita style and removed rules from ~/.config/gtk-4.0/.',
                timeout: 5,
            }));
        });

        const supportBtn = createIconButton({
            iconName: 'emblem-favorite-symbolic',
            label: 'Buy me a coffee',
            tooltipText: 'Support development on buycoffee.to/e.mikolaj',
            height: 38,
        });
        supportBtn.set_halign(Gtk.Align.FILL);
        supportBtn.connect('clicked', () => {
            try {
                Gio.AppInfo.launch_default_for_uri('https://buycoffee.to/e.mikolaj', null);
            } catch (e) {
                console.warn('[adwita-square] Could not open support link:', e);
            }
        });

        secondaryBtnsBox.append(restoreBtn);
        secondaryBtnsBox.append(supportBtn);

        const tipRow = new Gtk.Box({
            orientation: Gtk.Orientation.HORIZONTAL,
            spacing: 6,
        });
        tipRow.append(new Gtk.Image({
            icon_name: 'dialog-information-symbolic',
            pixel_size: 16,
            valign: Gtk.Align.START,
            css_classes: ['dim-label'],
        }));
        const tipLabel = createWrappedLabel(
            'Tip: To ensure styles apply cleanly across all open apps, log out and back in after saving.',
            ['dim-label']
        );
        tipLabel.set_hexpand(true);
        tipRow.append(tipLabel);

        actionBox.append(saveBtn);
        actionBox.append(secondaryBtnsBox);
        actionBox.append(tipRow);
        return actionBox;
    }
}
