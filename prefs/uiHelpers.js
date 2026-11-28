/*
 * Adwita Square - Preferences UI Helpers & Shared Styles
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function createCard(spacing = 8, marginBottom = 4) {
    return new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing,
        css_classes: ['card'],
        margin_start: 6,
        margin_end: 6,
        margin_top: 4,
        margin_bottom: marginBottom,
    });
}

export function createCardHeader(title) {
    return new Gtk.Label({
        label: `<b>${title}</b>`,
        use_markup: true,
        xalign: 0,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD,
        natural_wrap_mode: Gtk.NaturalWrapMode.NONE,
        margin_start: 12,
        margin_end: 12,
        margin_top: 8,
        css_classes: ['heading'],
    });
}

export function createWrappedLabel(label, cssClasses = ['dim-label']) {
    return new Gtk.Label({
        label,
        xalign: 0,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD,
        natural_wrap_mode: Gtk.NaturalWrapMode.NONE,
        css_classes: cssClasses,
    });
}

export function createIconButton({ iconName, label, cssClasses = [], tooltipText = '', height = -1 }) {
    const btn = new Gtk.Button({
        child: new Adw.ButtonContent({
            icon_name: iconName,
            label,
        }),
        css_classes: cssClasses,
        tooltip_text: tooltipText || null,
    });
    if (height > 0)
        btn.set_size_request(-1, height);
    return btn;
}

export function createIconToggleButton({ iconName, label, active, group = null, cssClasses = [] }) {
    const props = {
        child: new Adw.ButtonContent({
            icon_name: iconName,
            label,
        }),
        active,
        css_classes: cssClasses,
    };
    if (group)
        props.group = group;
    return new Gtk.ToggleButton(props);
}

export function createSliderControl({
    formatLabel,
    min,
    max,
    step,
    value,
    description = '',
    sensitive = true,
    marginBottom = 0,
    onChanged,
}) {
    const box = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 4,
        margin_start: 12,
        margin_end: 12,
        margin_top: 2,
        margin_bottom: marginBottom,
    });

    const label = new Gtk.Label({
        label: formatLabel(value),
        xalign: 0,
    });
    box.append(label);

    if (description)
        box.append(createWrappedLabel(description, ['dim-label']));

    const scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, min, max, step);
    scale.set_value(value);
    scale.set_draw_value(false);
    scale.set_sensitive(sensitive);
    scale.connect('value-changed', () => {
        const rounded = Math.round(scale.get_value());
        label.set_text(formatLabel(rounded));
        onChanged(rounded);
    });
    box.append(scale);

    return { box, label, scale };
}

export function createTabBox() {
    return new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 12,
        hexpand: true,
        vexpand: true,
        margin_end: 6,
        margin_start: 2,
        margin_top: 8,
        margin_bottom: 4,
    });
}

export function wrapInScrolledWindow(child) {
    const scrolled = new Gtk.ScrolledWindow({
        hscrollbar_policy: Gtk.PolicyType.NEVER,
        vscrollbar_policy: Gtk.PolicyType.AUTOMATIC,
        hexpand: true,
        vexpand: true,
    });
    scrolled.set_child(child);
    return scrolled;
}

export function buildVariantButtonCss(accentHex, borderAccent, hoverAccent) {
    return `
        .variant-toggle-btn {
            border-radius: 8px;
            font-weight: 600;
            padding: 8px 16px;
            border: 2px solid transparent;
            transition: all 150ms ease;
        }
        .variant-toggle-btn:checked {
            background-color: ${accentHex} !important;
            color: #ffffff !important;
            border-color: ${borderAccent} !important;
            font-weight: bold !important;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
        }
        .variant-toggle-btn:checked:hover {
            background-color: ${hoverAccent} !important;
            color: #ffffff !important;
        }
    `;
}

export function buildPrefsCss(accentPresets) {
    const accentRules = Object.entries(accentPresets).map(([key, preset]) => `
        .accent-button.${key}, .accent-button.accent-${key} {
            background-color: ${preset.hex};
            --accent-bg-color: ${preset.hex};
        }
    `).join('\n');

    return `
        .accent-button {
            border-radius: 9999px;
            padding: 3px;
            min-width: 26px;
            min-height: 26px;
            outline: none;
            background-clip: content-box;
            box-shadow: none;
            border: none;
            transition: box-shadow 150ms ease, transform 100ms ease;
        }
        .accent-button:hover {
            box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent-bg-color) 45%, transparent);
        }
        .accent-button:checked {
            box-shadow: 0 0 0 3px var(--accent-bg-color);
            background-clip: content-box;
        }
        .auto-accent-circle {
            border-radius: 9999px;
            padding: 3px;
            min-width: 26px;
            min-height: 26px;
            outline: none;
            background-clip: content-box;
            box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.25);
            transition: box-shadow 150ms ease, opacity 150ms ease;
        }
        .auto-accent-circle.active {
            box-shadow: 0 0 0 3px var(--accent-bg-color);
        }
        ${accentRules}

        notebook > header {
            background-color: transparent;
            border: none;
            border-bottom: 1px solid alpha(currentColor, 0.15);
            padding: 0 4px;
            margin-bottom: 2px;
        }
        notebook > header tab {
            padding: 8px 18px;
            border: none;
            background: transparent;
            outline: none;
            box-shadow: none;
            color: alpha(currentColor, 0.7);
            font-weight: 500;
            border-bottom: 2px solid transparent;
            transition: color 150ms ease, border-color 150ms ease;
        }
        notebook > header tab:checked {
            color: @accent_color;
            border-bottom: 2px solid @accent_color;
        }
        notebook > header tab:hover:not(:checked) {
            color: currentColor;
        }
        notebook > stack {
            border: none;
            background: transparent;
        }

        flowbox > flowboxchild {
            padding: 0;
            margin: 0;
            border-radius: 12px;
            background: transparent;
        }
        flowbox > flowboxchild:focus {
            outline: none;
        }
        aspectframe {
            border: none;
            background: transparent;
            padding: 0;
            margin: 0;
        }
        .wallpaper-thumbnail-card {
            border-radius: 10px;
            padding: 0;
            border: 2px solid transparent;
            background-color: alpha(currentColor, 0.08);
            transition: transform 120ms ease, box-shadow 150ms ease, border-color 150ms ease;
        }
        .wallpaper-thumbnail-card:hover {
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
            transform: translateY(-1px);
        }
        .wallpaper-card-active {
            border: 2px solid var(--accent-bg-color, #3584e4) !important;
            box-shadow: 0 0 0 2px var(--accent-bg-color, #3584e4);
        }
        .wallpaper-check-badge {
            background-color: var(--accent-bg-color, #3584e4);
            color: #ffffff;
            border-radius: 9999px;
            min-width: 16px;
            min-height: 16px;
            padding: 2px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
        }
        .wallpaper-close-btn {
            background-color: rgba(0, 0, 0, 0.65);
            color: #ffffff;
            border-radius: 9999px;
            min-width: 16px;
            min-height: 16px;
            padding: 2px;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
        }
        .wallpaper-close-btn:hover {
            background-color: #e01b24;
            color: #ffffff;
        }
        .wallpaper-video-badge {
            background-color: rgba(0, 0, 0, 0.72);
            color: #ffffff;
            border-radius: 4px;
            padding: 1px 4px;
            font-size: 9px;
            font-weight: bold;
        }
    `;
}
