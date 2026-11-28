/*
 * Adwita Square - Windows Preferences Tab
 * Window controls, dynamic top bar, window/sidebar sliders, and browser integration.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import * as BrowserTheme from '../lib/browserTheme.js';
import * as ThemeGenerator from '../lib/themeGenerator.js';
import {
    createCard,
    createCardHeader,
    createSliderControl,
    createTabBox,
    createWrappedLabel,
} from './uiHelpers.js';

export function buildWindowsTab(ctx) {
    const { state, settings, window } = ctx;
    const container = createTabBox();

    container.append(_buildWindowControlsCard(ctx));
    container.append(_buildDynamicPanelCard(state, settings));
    container.append(_buildWindowSlidersCard(ctx));
    container.append(_buildBrowsersCard(state, settings, window));

    return container;
}

function _buildWindowControlsCard(ctx) {
    const { state, window } = ctx;
    const card = createCard(8);
    card.append(createCardHeader('Window Controls [Experimental]'));

    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
        margin_bottom: 10,
    });

    const sw = new Gtk.Switch({
        active: state.controlButtons,
        valign: Gtk.Align.CENTER,
    });
    sw.connect('notify::active', () => {
        state.controlButtons = sw.active;
        if (state.controlButtons && ThemeGenerator.ensureWindowControlsEnabled()) {
            window.add_toast(new Adw.Toast({
                title: 'Enabled minimize and maximize buttons in system',
                timeout: 3,
            }));
        }
        ctx.updatePreview();
    });

    row.append(new Gtk.Label({
        label: 'Stacked window controls [Experimental]',
        xalign: 0,
        hexpand: true,
    }));
    row.append(sw);
    card.append(row);
    return card;
}

function _buildDynamicPanelCard(state, settings) {
    const card = createCard(8);
    card.append(createCardHeader('Top Bar &amp; Window Integration'));

    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
        margin_bottom: 12,
    });

    const textBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    textBox.append(new Gtk.Label({ label: 'Adapt top bar to maximized window', xalign: 0 }));
    textBox.append(createWrappedLabel(
        'The top bar takes the solid background color of the maximized window ' +
        '(black for dark theme, white for light theme) for a seamless look.',
        ['dim-label', 'caption']
    ));

    const sw = new Gtk.Switch({
        active: state.dynamicPanelMaximized,
        valign: Gtk.Align.CENTER,
    });
    sw.connect('notify::active', () => {
        state.dynamicPanelMaximized = sw.active;
        settings.set_boolean('dynamic-panel-maximized', state.dynamicPanelMaximized);
    });

    row.append(textBox);
    row.append(sw);
    card.append(row);
    return card;
}

function _buildWindowSlidersCard(ctx) {
    const { state } = ctx;
    const card = createCard(12);
    card.append(createCardHeader('Windows &amp; Sidebar'));

    const opacitySlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (Opaque)' : (val === 100 ? ' (Fully transparent)' : '');
            return `Window & sidebar opacity: ${val}%${extra}`;
        },
        min: 0,
        max: 100,
        step: 1,
        value: state.opacity,
        onChanged: val => {
            state.opacity = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(opacitySlider.box);

    const blurSlider = createSliderControl({
        formatLabel: val => `Window background blur [Beta]: ${val}px${val === 0 ? ' (Disabled)' : ''}`,
        description: 'Beta feature - experimental background blur effect behind application windows.',
        min: 0,
        max: 40,
        step: 1,
        value: state.blur,
        onChanged: val => {
            state.blur = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(blurSlider.box);

    const cornerSlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (Sharp corners)' : (val === 3 ? ' (Default: 3px)' : '');
            return `Corner radius: ${val}px${extra}`;
        },
        min: 0,
        max: 20,
        step: 1,
        value: state.cornerRadius,
        marginBottom: 6,
        onChanged: val => {
            state.cornerRadius = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(cornerSlider.box);

    const buttonSizeSlider = createSliderControl({
        formatLabel: val => `Window headerbar buttons: ${val}x${val} px`,
        description: 'Size of window control buttons (close, minimize, maximize) in the headerbar.',
        min: 20,
        max: 48,
        step: 1,
        value: state.buttonSize,
        marginBottom: 12,
        onChanged: val => {
            state.buttonSize = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(buttonSizeSlider.box);

    return card;
}

function _buildBrowsersCard(state, settings, window) {
    const card = createCard(10);
    card.append(createCardHeader('Web Browsers'));

    const desc = createWrappedLabel(
        'Adwita Square style integration for browser windows. Firefox and Chrome/Chromium ' +
        'always use classic horizontal square window controls.',
        ['dim-label']
    );
    desc.set_margin_start(12);
    desc.set_margin_end(12);
    desc.set_margin_bottom(4);
    card.append(desc);

    card.append(_buildBrowserSwitchRow({
        title: 'Mozilla Firefox (tabs &amp; toolbars)',
        subtitle: 'Applies square tabs, sleek address bar, and accent color in Firefox (userChrome.css).',
        active: state.firefoxTheme,
        marginBottom: 6,
        onToggle: active => {
            state.firefoxTheme = active;
            settings.set_boolean('firefox-theme', active);
            const res = active
                ? BrowserTheme.applyFirefoxTheme({
                    variant: state.variant,
                    accentColor: state.accent,
                    cornerRadius: state.cornerRadius,
                    buttonSize: state.buttonSize,
                })
                : BrowserTheme.removeFirefoxTheme();
            window.add_toast(new Adw.Toast({ title: res.message, timeout: active ? 4 : 3 }));
        },
    }));

    card.append(_buildBrowserSwitchRow({
        title: 'Google Chrome &amp; Chromium (system title bar &amp; borders)',
        subtitle: 'Enforces system headerbar with square buttons and GTK theme.',
        active: state.chromiumTheme,
        marginBottom: 10,
        onToggle: active => {
            state.chromiumTheme = active;
            settings.set_boolean('chromium-theme', active);
            const res = BrowserTheme.applyChromiumTheme(active);
            window.add_toast(new Adw.Toast({ title: res.message, timeout: 4 }));
        },
    }));

    return card;
}

function _buildBrowserSwitchRow({ title, subtitle, active, marginBottom, onToggle }) {
    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 6,
        margin_bottom: marginBottom,
    });

    const textBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    textBox.append(new Gtk.Label({
        label: `<b>${title}</b>`,
        use_markup: true,
        xalign: 0,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD,
        natural_wrap_mode: Gtk.NaturalWrapMode.NONE,
    }));
    textBox.append(createWrappedLabel(subtitle, ['dim-label']));

    const sw = new Gtk.Switch({
        active,
        valign: Gtk.Align.CENTER,
    });
    sw.connect('notify::active', () => onToggle(sw.active));

    row.append(textBox);
    row.append(sw);
    return row;
}
