/*
 * Adwita Square - General Preferences Tab
 * Theme variant, accent color, automatic wallpaper accent, and Adwaita notice.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';
import * as ThemeGenerator from '../lib/themeGenerator.js';
import {
    buildVariantButtonCss,
    createCard,
    createCardHeader,
    createIconToggleButton,
    createSliderControl,
    createTabBox,
} from './uiHelpers.js';

export function buildGeneralTab(ctx) {
    const { state, window, interfaceSettings, bgSettings } = ctx;
    const container = createTabBox();

    container.append(_buildThemeNoticeCard(window));

    const variantStyleProvider = new Gtk.CssProvider();
    const updateVariantButtonStyles = () => {
        const preset = ThemeGenerator.ACCENT_PRESETS[state.accent] || ThemeGenerator.ACCENT_PRESETS.blue;
        const borderAccent = ThemeGenerator.adjustBrightness(preset.hex, -0.2);
        const hoverAccent = ThemeGenerator.adjustBrightness(preset.hex, 0.1);
        variantStyleProvider.load_from_string(
            buildVariantButtonCss(preset.hex, borderAccent, hoverAccent)
        );
    };

    updateVariantButtonStyles();
    const display = Gdk.Display.get_default();
    if (display) {
        Gtk.StyleContext.add_provider_for_display(
            display,
            variantStyleProvider,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 2
        );
        ctx.onDestroy(() => Gtk.StyleContext.remove_provider_for_display(display, variantStyleProvider));
    }

    const accentButtons = {};
    let updateAutoColorPreview = () =>
        ThemeGenerator.extractAccentFromWallpaper(state.variant === 'dark') || 'blue';

    const syncAutoAccentForVariant = (variant) => {
        state.variant = variant;
        const autoColor = updateAutoColorPreview();
        if (state.autoAccent && autoColor && ThemeGenerator.ACCENT_PRESETS[autoColor] && state.accent !== autoColor) {
            state.accent = autoColor;
            if (accentButtons[autoColor])
                accentButtons[autoColor].active = true;
            updateVariantButtonStyles();
            ctx.scheduleLiveSettingsSync();
        }
        ctx.updatePreview();
    };

    // Variant selection card
    const variantFrame = createCard(8);
    variantFrame.append(createCardHeader('Theme Variant (Light / Dark)'));

    const variantButtonsBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        homogeneous: true,
        margin_start: 12,
        margin_end: 12,
        margin_bottom: 12,
    });

    const lightBtn = createIconToggleButton({
        iconName: 'weather-clear-symbolic',
        label: 'Light',
        active: state.variant === 'light',
        cssClasses: ['variant-toggle-btn'],
    });
    const darkBtn = createIconToggleButton({
        iconName: 'weather-clear-night-symbolic',
        label: 'Dark',
        active: state.variant === 'dark',
        group: lightBtn,
        cssClasses: ['variant-toggle-btn'],
    });

    lightBtn.connect('toggled', () => {
        if (lightBtn.active)
            syncAutoAccentForVariant('light');
    });
    darkBtn.connect('toggled', () => {
        if (darkBtn.active)
            syncAutoAccentForVariant('dark');
    });

    variantButtonsBox.append(lightBtn);
    variantButtonsBox.append(darkBtn);
    variantFrame.append(variantButtonsBox);
    container.append(variantFrame);

    // Accent color card
    const accentFrame = createCard(8);
    accentFrame.append(createCardHeader('Accent Color'));

    const accentBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        halign: Gtk.Align.CENTER,
        margin_start: 12,
        margin_end: 12,
        margin_top: 8,
        margin_bottom: 8,
    });

    let firstToggle = null;
    for (const [key, preset] of Object.entries(ThemeGenerator.ACCENT_PRESETS)) {
        const toggle = new Gtk.ToggleButton({
            active: state.accent === key,
            tooltip_text: preset.name,
            css_classes: ['accent-button', key, `accent-${key}`],
            width_request: 26,
            height_request: 26,
        });

        if (!firstToggle)
            firstToggle = toggle;
        else
            toggle.set_group(firstToggle);

        toggle.connect('toggled', () => {
            if (toggle.active) {
                state.accent = key;
                updateVariantButtonStyles();
                ctx.scheduleLiveSettingsSync();
                ctx.updatePreview();
            }
        });

        accentButtons[key] = toggle;
        accentBox.append(toggle);
    }
    accentFrame.append(accentBox);

    // Automatic accent row
    const autoAccentBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 4,
        margin_bottom: 8,
    });
    const autoColorPreview = new Gtk.Box({
        width_request: 26,
        height_request: 26,
        valign: Gtk.Align.CENTER,
        css_classes: ['accent-button', 'auto-accent-circle'],
    });
    const autoAccentSwitch = new Gtk.Switch({
        active: state.autoAccent,
        valign: Gtk.Align.CENTER,
    });

    updateAutoColorPreview = () => {
        const detected = ThemeGenerator.extractAccentFromWallpaper(state.variant === 'dark') || 'blue';
        const preset = ThemeGenerator.ACCENT_PRESETS[detected] || ThemeGenerator.ACCENT_PRESETS.blue;

        for (const key of Object.keys(ThemeGenerator.ACCENT_PRESETS)) {
            autoColorPreview.remove_css_class(key);
            autoColorPreview.remove_css_class(`accent-${key}`);
        }
        autoColorPreview.add_css_class(detected);
        autoColorPreview.add_css_class(`accent-${detected}`);
        autoColorPreview.set_tooltip_text(`Automatic: ${preset.name}`);

        if (state.autoAccent) {
            autoColorPreview.add_css_class('active');
            autoColorPreview.set_opacity(1.0);
        } else {
            autoColorPreview.remove_css_class('active');
            autoColorPreview.set_opacity(0.45);
        }
        return detected;
    };

    autoAccentSwitch.connect('notify::active', () => {
        state.autoAccent = autoAccentSwitch.active;
        accentBox.set_sensitive(!state.autoAccent);
        const autoColor = updateAutoColorPreview();
        if (state.autoAccent && autoColor && ThemeGenerator.ACCENT_PRESETS[autoColor]) {
            state.accent = autoColor;
            if (accentButtons[autoColor])
                accentButtons[autoColor].active = true;
            updateVariantButtonStyles();
            ctx.syncLiveSettingsNow();
            ctx.updatePreview();
        } else {
            ctx.syncLiveSettingsNow();
        }
    });

    updateAutoColorPreview();
    accentBox.set_sensitive(!state.autoAccent);

    autoAccentBox.append(new Gtk.Label({ label: 'Automatic color', xalign: 0, hexpand: true }));
    autoAccentBox.append(autoColorPreview);
    autoAccentBox.append(autoAccentSwitch);
    accentFrame.append(autoAccentBox);

    // Accent strength slider
    const strengthControl = createSliderControl({
        formatLabel: val => `Accent strength (sidebar): ${val}%`,
        min: 0,
        max: 100,
        step: 5,
        value: state.accentStrength,
        marginBottom: 12,
        onChanged: val => {
            state.accentStrength = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    accentFrame.append(strengthControl.box);
    container.append(accentFrame);

    // Watch external system accent & wallpaper changes
    if (interfaceSettings && interfaceSettings.settings_schema.has_key('accent-color')) {
        const sigId = interfaceSettings.connect('changed::accent-color', () => {
            if (state.autoAccent)
                return;
            const sysColor = interfaceSettings.get_string('accent-color');
            if (sysColor && accentButtons[sysColor] && state.accent !== sysColor) {
                state.accent = sysColor;
                accentButtons[sysColor].active = true;
                updateVariantButtonStyles();
                ctx.updatePreview();
            }
        });
        ctx.onDestroy(() => interfaceSettings.disconnect(sigId));
    }

    if (bgSettings) {
        const onWallpaperChanged = () => {
            const autoColor = updateAutoColorPreview();
            if (state.autoAccent && autoColor && ThemeGenerator.ACCENT_PRESETS[autoColor] && state.accent !== autoColor) {
                state.accent = autoColor;
                if (accentButtons[autoColor])
                    accentButtons[autoColor].active = true;
                updateVariantButtonStyles();
                ctx.syncLiveSettingsNow();
                ctx.updatePreview();
            }
        };
        const uriId = bgSettings.connect('changed::picture-uri', onWallpaperChanged);
        const darkUriId = bgSettings.connect('changed::picture-uri-dark', onWallpaperChanged);
        ctx.onDestroy(() => {
            bgSettings.disconnect(uriId);
            bgSettings.disconnect(darkUriId);
        });
    }

    return container;
}

function _buildThemeNoticeCard(window) {
    const currentSystemTheme = ThemeGenerator.getSystemGtkTheme();
    const isAdwaita = currentSystemTheme.toLowerCase().includes('adwaita');

    const box = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        css_classes: ['card'],
        margin_top: 6,
        margin_bottom: 6,
        margin_start: 6,
        margin_end: 6,
    });

    const noticeIcon = new Gtk.Image({
        icon_name: isAdwaita ? 'emblem-ok-symbolic' : 'dialog-warning-symbolic',
        pixel_size: 24,
    });
    box.append(noticeIcon);

    const labelBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    const title = new Gtk.Label({
        label: isAdwaita ? '<b>Adwaita system theme is active</b>' : '<b>Adwaita system theme required</b>',
        use_markup: true,
        xalign: 0,
        css_classes: ['heading'],
    });
    const desc = new Gtk.Label({
        label: isAdwaita
            ? 'System is using Adwaita theme; styles will apply fully.'
            : `Current theme: "${currentSystemTheme}". Adwaita must be selected for styling to apply properly.`,
        xalign: 0,
        wrap: true,
        css_classes: ['dim-label'],
    });
    labelBox.append(title);
    labelBox.append(desc);
    box.append(labelBox);

    if (!isAdwaita) {
        const setAdwaitaBtn = new Gtk.Button({
            label: 'Set Adwaita',
            valign: Gtk.Align.CENTER,
            css_classes: ['suggested-action'],
        });
        setAdwaitaBtn.connect('clicked', () => {
            ThemeGenerator.setSystemGtkThemeToAdwaita();
            title.set_markup('<b>Adwaita theme has been set!</b>');
            desc.set_text('System theme has been switched to Adwaita.');
            noticeIcon.set_from_icon_name('emblem-ok-symbolic');
            setAdwaitaBtn.set_sensitive(false);
            window.add_toast(new Adw.Toast({ title: 'Adwaita system theme has been applied' }));
        });
        box.append(setAdwaitaBtn);
    }

    return box;
}
