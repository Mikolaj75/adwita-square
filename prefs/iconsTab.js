/*
 * Adwita Square - Icons Preferences Tab
 * Squircle icon theme generator settings and actions.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import * as IconThemeGenerator from '../lib/iconThemeGenerator.js';
import {
    createCard,
    createCardHeader,
    createIconButton,
    createSliderControl,
    createTabBox,
    createWrappedLabel,
} from './uiHelpers.js';

const PALETTE_MODES = ['colored', 'accent', 'adaptive'];

export function buildIconsTab(ctx) {
    const { state, window } = ctx;
    const container = createTabBox();

    const card = createCard(12, 8);
    card.append(createCardHeader('Icon Shape &amp; Squircle Theme Generator (adwita-square)'));

    const desc = createWrappedLabel(
        'Configures a uniform squircle tile shape in GNOME Shell and generates a two-tone ' +
        'vector icon set in ~/.icons/adwita-square based on Adwaita.',
        ['dim-label']
    );
    desc.set_margin_start(12);
    desc.set_margin_end(12);
    card.append(desc);

    const switchRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
        margin_bottom: 4,
    });
    const switchTitle = new Gtk.Label({
        label: 'Force uniform icon shape',
        xalign: 0,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD,
        natural_wrap_mode: Gtk.NaturalWrapMode.NONE,
        hexpand: true,
    });
    const shapeSwitch = new Gtk.Switch({
        active: state.forceIconShape,
        valign: Gtk.Align.CENTER,
    });
    switchRow.append(switchTitle);
    switchRow.append(shapeSwitch);
    card.append(switchRow);

    const radiusSlider = createSliderControl({
        formatLabel: val => `Squircle corner radius: ${val} px`,
        min: 4,
        max: 36,
        step: 1,
        value: state.iconSquircleRadius,
        sensitive: state.forceIconShape,
        onChanged: val => {
            state.iconSquircleRadius = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(radiusSlider.box);

    const borderSlider = createSliderControl({
        formatLabel: val => val === 0 ? 'Icon border width: 0 px (no border)' : `Icon border width: ${val} px`,
        min: 0,
        max: 5,
        step: 1,
        value: state.iconBorderWidth,
        sensitive: state.forceIconShape,
        onChanged: val => {
            state.iconBorderWidth = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(borderSlider.box);

    const opacitySlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (Fully opaque)' : (val === 100 ? ' (Fully transparent)' : '');
            return `Icon background transparency: ${val}%${extra}`;
        },
        min: 0,
        max: 100,
        step: 1,
        value: state.iconOpacity,
        sensitive: state.forceIconShape,
        onChanged: val => {
            state.iconOpacity = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(opacitySlider.box);

    const scaleSlider = createSliderControl({
        formatLabel: val => `Inner icon scale: ${val}%`,
        min: 50,
        max: 90,
        step: 2,
        value: state.iconShapeScale,
        sensitive: state.forceIconShape,
        onChanged: val => {
            state.iconShapeScale = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(scaleSlider.box);

    const sizeSlider = createSliderControl({
        formatLabel: val => `Shell container size: ${val}x${val} px`,
        min: 40,
        max: 96,
        step: 2,
        value: state.iconShapeSize,
        sensitive: state.forceIconShape,
        onChanged: val => {
            state.iconShapeSize = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(sizeSlider.box);

    // Palette mode dropdown
    const paletteBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 4,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
    });
    paletteBox.append(new Gtk.Label({ label: 'Icon color palette (Palette mode):', xalign: 0 }));

    const paletteModel = new Gtk.StringList();
    paletteModel.append('Original colors (Multicolor)');
    paletteModel.append('Adaptive with accent (System accent)');
    paletteModel.append('Adaptive two-tone (White icon)');

    let selectedIdx = PALETTE_MODES.indexOf(state.iconPaletteMode);
    if (selectedIdx === -1)
        selectedIdx = PALETTE_MODES.indexOf('accent');

    const paletteDropDown = new Gtk.DropDown({
        model: paletteModel,
        selected: selectedIdx,
        sensitive: state.forceIconShape,
    });
    paletteDropDown.connect('notify::selected', () => {
        state.iconPaletteMode = PALETTE_MODES[paletteDropDown.selected] || 'accent';
        ctx.scheduleLiveSettingsSync();
        ctx.updatePreview();
    });
    paletteBox.append(paletteDropDown);
    card.append(paletteBox);

    // Auto-regenerate switch
    const autoRegenBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
        margin_bottom: 4,
    });
    const autoRegenTextBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    autoRegenTextBox.append(new Gtk.Label({
        label: 'Automatically refresh icons in background',
        xalign: 0,
    }));
    autoRegenTextBox.append(createWrappedLabel(
        'When the accent color or wallpaper changes, the adaptive accent style ' +
        'automatically refreshes icons in the background.',
        ['dim-label']
    ));
    const autoRegenSwitch = new Gtk.Switch({
        active: state.iconAutoRegen,
        valign: Gtk.Align.CENTER,
        sensitive: state.forceIconShape,
    });
    autoRegenSwitch.connect('notify::active', () => {
        state.iconAutoRegen = autoRegenSwitch.active;
        ctx.scheduleLiveSettingsSync();
    });
    autoRegenBox.append(autoRegenTextBox);
    autoRegenBox.append(autoRegenSwitch);
    card.append(autoRegenBox);

    // Progress & status
    const statusBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 6,
        margin_start: 12,
        margin_end: 12,
        margin_top: 8,
    });
    const progressBar = new Gtk.ProgressBar({
        fraction: 0,
        hexpand: true,
        visible: false,
    });
    const statusLabel = new Gtk.Label({
        label: 'Ready to generate icons in ~/.icons/adwita-square',
        xalign: 0,
        wrap: true,
        css_classes: ['dim-label'],
    });
    statusBox.append(progressBar);
    statusBox.append(statusLabel);
    card.append(statusBox);

    // Action buttons
    const btnBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 12,
        margin_end: 12,
        margin_top: 6,
        margin_bottom: 12,
        homogeneous: true,
    });

    const generateBtn = createIconButton({
        iconName: 'system-run-symbolic',
        label: 'Generate Icon Set',
        cssClasses: ['suggested-action'],
        height: 40,
    });
    generateBtn.set_sensitive(state.forceIconShape);

    const applyBtn = createIconButton({
        iconName: 'emblem-ok-symbolic',
        label: 'Activate Icon Theme',
        cssClasses: ['accent'],
        height: 40,
    });
    applyBtn.set_sensitive(GLib.file_test(IconThemeGenerator.getIconThemeDir(), GLib.FileTest.IS_DIR));

    const dependentWidgets = [
        radiusSlider.scale,
        borderSlider.scale,
        sizeSlider.scale,
        scaleSlider.scale,
        opacitySlider.scale,
        paletteDropDown,
        autoRegenSwitch,
        generateBtn,
    ];

    shapeSwitch.connect('notify::active', () => {
        state.forceIconShape = shapeSwitch.active;
        for (const widget of dependentWidgets)
            widget.set_sensitive(state.forceIconShape);
        ctx.scheduleLiveSettingsSync();
        ctx.updatePreview();
    });

    generateBtn.connect('clicked', () => {
        generateBtn.set_sensitive(false);
        applyBtn.set_sensitive(false);
        progressBar.set_visible(true);
        progressBar.set_fraction(0);
        statusLabel.set_text('Starting icon generation...');

        IconThemeGenerator.generateFullIconThemeChunked(
            {
                cornerRadius: state.iconSquircleRadius,
                borderWidth: state.iconBorderWidth,
                opacity: state.iconOpacity > 0 ? (100 - state.iconOpacity) : 100,
                innerScale: state.iconShapeScale / 100,
                accentColor: state.accent,
                paletteMode: state.iconPaletteMode,
            },
            (current, total, appName) => {
                progressBar.set_fraction(total > 0 ? current / total : 0);
                statusLabel.set_text(`Processing (${current}/${total}): ${appName || ''}`);
            },
            result => {
                generateBtn.set_sensitive(true);
                applyBtn.set_sensitive(true);
                progressBar.set_fraction(1.0);
                statusLabel.set_markup(
                    `<b>Generated ${result.generatedCount} icons in ~/.icons/adwita-square.</b>`
                );
                window.add_toast(new Adw.Toast({
                    title: `Generated ${result.generatedCount} icons! Click 'Activate Icon Theme' and log out/in.`,
                    timeout: 6,
                }));
            }
        );
    });

    applyBtn.connect('clicked', () => {
        if (IconThemeGenerator.applyIconTheme()) {
            const dialog = new Adw.MessageDialog({
                transient_for: window,
                heading: 'Relogin Required',
                body: 'The adwita-square icon theme has been activated in GNOME.\n\n' +
                    'Log out and log back in so all applications, the dock, and the app grid reload the new icons.',
            });
            dialog.add_response('ok', 'Got it');
            dialog.set_default_response('ok');
            dialog.present();
        } else {
            window.add_toast(new Adw.Toast({
                title: 'Error activating icon theme.',
                timeout: 4,
            }));
        }
    });

    btnBox.append(generateBtn);
    btnBox.append(applyBtn);
    card.append(btnBox);

    container.append(card);
    return container;
}
