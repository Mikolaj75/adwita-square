/*
 * Adwita Square - Live Preview Panel
 * Mock Adwaita window and squircle icon grid preview in the preferences window.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Gdk from 'gi://Gdk';
import Gtk from 'gi://Gtk';
import * as IconThemeGenerator from '../lib/iconThemeGenerator.js';
import * as ThemeGenerator from '../lib/themeGenerator.js';

const SIDEBAR_ITEMS = [
    { icon: 'folder-symbolic', label: 'Files', selected: false },
    { icon: 'folder-download-symbolic', label: 'Downloads', selected: true },
    { icon: 'folder-pictures-symbolic', label: 'Pictures', selected: false },
    { icon: 'folder-music-symbolic', label: 'Music', selected: false },
];

const PREVIEW_APPS = [
    { id: 'files', name: 'Files', icons: ['org.gnome.Nautilus', 'system-file-manager', 'nautilus', 'folder'] },
    { id: 'calendar', name: 'Calendar', icons: ['org.gnome.Calendar', 'x-office-calendar', 'calendar'] },
    { id: 'calc', name: 'Calc', icons: ['org.gnome.Calculator', 'gnome-calculator', 'accessories-calculator'] },
    { id: 'software', name: 'Software', icons: ['org.gnome.Software', 'system-software-install', 'software-store'] },
    { id: 'settings', name: 'Settings', icons: ['org.gnome.Settings', 'gnome-control-center', 'preferences-system'] },
    { id: 'terminal', name: 'Terminal', icons: ['org.gnome.Ptyxis', 'ptyxis', 'org.gnome.Console', 'utilities-terminal'] },
    { id: 'editor', name: 'Editor', icons: ['org.gnome.TextEditor', 'org.gnome.gedit', 'accessories-text-editor'] },
    { id: 'browser', name: 'Web', icons: ['firefox', 'org.mozilla.firefox', 'google-chrome', 'web-browser'] },
    { id: 'music', name: 'Music', icons: ['org.gnome.Music', 'rhythmbox', 'io.bassi.Amberol', 'audio-player'] },
    { id: 'weather', name: 'Weather', icons: ['org.gnome.Weather', 'org.kde.kweather', 'weather-few-clouds'] },
];

function createSidebarItem({ icon, label, selected }) {
    const row = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 5,
        css_classes: selected ? ['preview-sidebar-item', 'selected'] : ['preview-sidebar-item'],
        can_focus: false,
        focusable: false,
    });
    row.append(new Gtk.Image({ icon_name: icon, pixel_size: 12 }));
    row.append(new Gtk.Label({ label, xalign: 0 }));
    return row;
}

export function buildPreviewPanel(ctx) {
    const { state } = ctx;

    const rightBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 8,
        hexpand: false,
        vexpand: false,
        valign: Gtk.Align.START,
        width_request: 300,
    });

    rightBox.append(new Gtk.Label({
        label: '<b>Live Preview</b>',
        use_markup: true,
        xalign: 0,
        css_classes: ['heading'],
    }));

    const mockWindow = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        name: 'adwita-square-preview',
        hexpand: false,
        vexpand: false,
        can_focus: false,
        focusable: false,
    });

    const mockHeader = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 6,
        css_classes: ['preview-header'],
        can_focus: false,
        focusable: false,
    });

    mockHeader.append(new Gtk.Button({
        icon_name: 'open-menu-symbolic',
        valign: Gtk.Align.CENTER,
        can_focus: false,
        focusable: false,
    }));

    const mockTitleBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 0,
        hexpand: true,
        halign: Gtk.Align.CENTER,
        can_focus: false,
        focusable: false,
    });
    mockTitleBox.append(new Gtk.Label({ label: 'Adwaita', css_classes: ['preview-title'] }));
    mockHeader.append(mockTitleBox);

    const windowControlsBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 3,
        valign: Gtk.Align.CENTER,
        can_focus: false,
        focusable: false,
    });
    mockHeader.append(windowControlsBox);

    const renderControls = () => {
        let child = windowControlsBox.get_first_child();
        while (child) {
            const next = child.get_next_sibling();
            windowControlsBox.remove(child);
            child = next;
        }

        if (state.controlButtons) {
            windowControlsBox.set_spacing(6);

            const splitBox = new Gtk.Box({
                orientation: Gtk.Orientation.VERTICAL,
                spacing: 0,
                valign: Gtk.Align.CENTER,
                css_classes: ['split-window-controls'],
                can_focus: false,
                focusable: false,
            });
            splitBox.append(new Gtk.Button({
                icon_name: 'window-maximize-symbolic',
                css_classes: ['window-btn-maximize'],
                can_focus: false,
                focusable: false,
            }));
            splitBox.append(new Gtk.Button({
                icon_name: 'window-minimize-symbolic',
                css_classes: ['window-btn-minimize'],
                can_focus: false,
                focusable: false,
            }));

            const hoverController = new Gtk.EventControllerMotion();
            hoverController.connect('motion', (_ctrl, _x, y) => {
                const half = splitBox.get_height() / 2;
                if (y < half) {
                    splitBox.remove_css_class('hover-bottom');
                    splitBox.add_css_class('hover-top');
                } else {
                    splitBox.remove_css_class('hover-top');
                    splitBox.add_css_class('hover-bottom');
                }
            });
            hoverController.connect('leave', () => {
                splitBox.remove_css_class('hover-top');
                splitBox.remove_css_class('hover-bottom');
            });
            splitBox.add_controller(hoverController);

            windowControlsBox.append(splitBox);
            windowControlsBox.append(new Gtk.Button({
                icon_name: 'window-close-symbolic',
                css_classes: ['window-btn', 'window-btn-close'],
                can_focus: false,
                focusable: false,
            }));
        } else {
            windowControlsBox.set_spacing(4);
            windowControlsBox.append(new Gtk.Button({
                icon_name: 'window-minimize-symbolic',
                css_classes: ['window-btn', 'window-btn-minimize'],
                can_focus: false,
                focusable: false,
            }));
            windowControlsBox.append(new Gtk.Button({
                icon_name: 'window-maximize-symbolic',
                css_classes: ['window-btn', 'window-btn-maximize'],
                can_focus: false,
                focusable: false,
            }));
            windowControlsBox.append(new Gtk.Button({
                icon_name: 'window-close-symbolic',
                css_classes: ['window-btn', 'window-btn-close'],
                can_focus: false,
                focusable: false,
            }));
        }
    };

    mockWindow.append(mockHeader);

    // Mock window body
    const mockBody = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        hexpand: false,
        vexpand: false,
        css_classes: ['preview-content'],
        can_focus: false,
        focusable: false,
    });

    const mockSidebar = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 3,
        width_request: 96,
        css_classes: ['preview-sidebar'],
        can_focus: false,
        focusable: false,
    });
    for (const item of SIDEBAR_ITEMS)
        mockSidebar.append(createSidebarItem(item));
    mockBody.append(mockSidebar);

    const mockContentArea = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 6,
        hexpand: true,
        margin_start: 8,
        margin_end: 8,
        margin_top: 8,
        margin_bottom: 8,
        css_classes: ['preview-main-content'],
        can_focus: false,
        focusable: false,
    });

    mockContentArea.append(new Gtk.Entry({
        placeholder_text: 'Search...',
        text: 'Notes_2026.txt',
        can_focus: false,
        focusable: false,
    }));

    const mockBtnRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 6,
        can_focus: false,
        focusable: false,
    });
    mockBtnRow.append(new Gtk.Button({
        label: 'Accent',
        css_classes: ['suggested-action'],
        can_focus: false,
        focusable: false,
    }));
    mockBtnRow.append(new Gtk.Button({ label: 'Normal', can_focus: false, focusable: false }));
    mockBtnRow.append(new Gtk.Button({
        label: 'Delete',
        css_classes: ['destructive-action'],
        can_focus: false,
        focusable: false,
    }));
    mockContentArea.append(mockBtnRow);

    const mockControlsRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        can_focus: false,
        focusable: false,
    });
    const mockSwitchBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 4,
        can_focus: false,
        focusable: false,
    });
    mockSwitchBox.append(new Gtk.Label({ label: 'Active:' }));
    mockSwitchBox.append(new Gtk.Switch({
        active: true,
        valign: Gtk.Align.CENTER,
        can_focus: false,
        focusable: false,
    }));
    mockControlsRow.append(mockSwitchBox);
    mockControlsRow.append(new Gtk.CheckButton({
        label: 'Option checked',
        active: true,
        can_focus: false,
        focusable: false,
    }));
    mockContentArea.append(mockControlsRow);

    const mockScale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 5);
    mockScale.set_value(65);
    mockScale.set_draw_value(false);
    mockScale.set_can_focus(false);
    mockScale.set_focusable(false);
    mockContentArea.append(mockScale);

    const mockCard = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        css_classes: ['card'],
        can_focus: false,
        focusable: false,
    });
    mockCard.append(new Gtk.Label({
        label: '<b>Adwaita Style with Corner Integration</b>',
        use_markup: true,
        xalign: 0,
        css_classes: ['heading'],
    }));
    mockCard.append(new Gtk.Label({
        label: 'Clean square buttons and left sidebar accent tinting.',
        xalign: 0,
        wrap: true,
        css_classes: ['dim-label'],
    }));
    mockContentArea.append(mockCard);

    mockBody.append(mockContentArea);
    mockWindow.append(mockBody);

    const previewDesktopCard = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        css_classes: ['preview-desktop-card'],
        hexpand: false,
        vexpand: false,
        valign: Gtk.Align.START,
    });
    previewDesktopCard.append(mockWindow);
    rightBox.append(previewDesktopCard);

    // Icon shape preview section
    rightBox.append(new Gtk.Label({
        label: '<b>Icon Shape Preview</b>',
        use_markup: true,
        xalign: 0,
        margin_top: 8,
        css_classes: ['heading'],
    }));

    const iconPreviewCard = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 8,
        css_classes: ['icon-preview-desktop-card'],
        hexpand: false,
        vexpand: false,
        valign: Gtk.Align.START,
    });

    const iconCardTopRow = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        hexpand: true,
    });
    iconCardTopRow.append(new Gtk.Label({
        label: 'Adwaita Square App Grid',
        css_classes: ['icon-preview-title'],
        xalign: 0,
        hexpand: true,
    }));
    const iconCardBadge = new Gtk.Label({
        label: 'Uniform Vector',
        css_classes: ['icon-preview-badge'],
    });
    iconCardTopRow.append(iconCardBadge);
    iconPreviewCard.append(iconCardTopRow);

    const defaultDisplay = Gdk.Display.get_default();
    const iconTheme = defaultDisplay ? Gtk.IconTheme.get_for_display(defaultDisplay) : null;
    const resolveIconName = (candidates) => {
        if (iconTheme) {
            for (const name of candidates) {
                if (iconTheme.has_icon(name))
                    return name;
            }
        }
        return candidates[0];
    };

    const row1 = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        halign: Gtk.Align.CENTER,
        hexpand: true,
        homogeneous: true,
    });
    const row2 = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        halign: Gtk.Align.CENTER,
        hexpand: true,
        homogeneous: true,
    });

    const iconWidgetItems = [];
    PREVIEW_APPS.forEach((app, idx) => {
        const itemBox = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 4,
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.CENTER,
            hexpand: true,
            css_classes: ['icon-shape-item-box'],
        });

        const squareContainer = new Gtk.Box({
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.CENTER,
            hexpand: false,
            vexpand: false,
            css_classes: ['icon-shape-container'],
        });
        squareContainer.set_size_request(state.iconShapeSize, state.iconShapeSize);

        const img = new Gtk.Image({
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.CENTER,
            hexpand: true,
            vexpand: true,
        });
        squareContainer.append(img);

        itemBox.append(squareContainer);
        itemBox.append(new Gtk.Label({
            label: app.name,
            css_classes: ['icon-shape-label'],
            halign: Gtk.Align.CENTER,
            justify: Gtk.Justification.CENTER,
        }));

        iconWidgetItems.push({ squareContainer, img, iconName: resolveIconName(app.icons), app });
        (idx < 5 ? row1 : row2).append(itemBox);
    });

    const iconGridBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 8,
        halign: Gtk.Align.FILL,
        hexpand: true,
        margin_top: 4,
        margin_bottom: 2,
    });
    iconGridBox.append(row1);
    iconGridBox.append(row2);
    iconPreviewCard.append(iconGridBox);
    rightBox.append(iconPreviewCard);

    const previewCssProvider = new Gtk.CssProvider();
    if (defaultDisplay) {
        Gtk.StyleContext.add_provider_for_display(
            defaultDisplay,
            previewCssProvider,
            Gtk.STYLE_PROVIDER_PRIORITY_USER + 50
        );
        ctx.onDestroy(() => Gtk.StyleContext.remove_provider_for_display(defaultDisplay, previewCssProvider));
    }

    const renderIcons = () => {
        if (!state.forceIconShape)
            iconCardBadge.set_text('Default Icons');
        else if (state.iconPaletteMode === 'colored')
            iconCardBadge.set_text('Multicolor Squircle');
        else if (state.iconPaletteMode === 'adaptive')
            iconCardBadge.set_text('Adaptive 2-Tone');
        else
            iconCardBadge.set_text('Accent Vector');

        for (const item of iconWidgetItems) {
            item.squareContainer.set_size_request(state.iconShapeSize, state.iconShapeSize);
            const paintable = IconThemeGenerator.generatePreviewIconPaintable(item.app, {
                cornerRadius: state.iconSquircleRadius,
                borderWidth: state.iconBorderWidth,
                opacity: state.iconOpacity > 0 ? (100 - state.iconOpacity) : 100,
                innerScale: state.iconShapeScale / 100,
                accentColor: state.accent,
                paletteMode: state.iconPaletteMode,
                targetSize: state.iconShapeSize,
                forceIconShape: state.forceIconShape,
                isDark: state.variant === 'dark',
                Gdk,
            });

            if (paintable) {
                item.img.set_from_paintable(paintable);
                item.img.set_pixel_size(state.iconShapeSize);
            } else if (item.iconName) {
                const factor = state.forceIconShape ? state.iconShapeScale / 100 : 0.85;
                item.img.set_pixel_size(Math.round(state.iconShapeSize * factor));
                item.img.set_from_icon_name(item.iconName);
            }
        }
    };

    const render = () => {
        renderControls();
        renderIcons();
        const previewCss = ThemeGenerator.generatePreviewCss({
            variant: state.variant,
            accentColor: state.accent,
            opacity: state.opacity,
            accentStrength: state.accentStrength,
            blur: state.blur,
            dockOpacity: state.dockOpacity,
            dockBlur: state.dockBlur,
            iconOpacity: state.iconOpacity,
            iconBlur: state.iconBlur,
            cornerRadius: state.cornerRadius,
            buttonSize: state.buttonSize,
            controlButtons: state.controlButtons,
            forceIconShape: state.forceIconShape,
            iconShapeScale: state.iconShapeScale,
            iconShapeSize: state.iconShapeSize,
            iconBorderWidth: state.iconBorderWidth,
            borderWidth: state.borderWidth,
            iconSquircleRadius: state.iconSquircleRadius,
            iconPaletteMode: state.iconPaletteMode,
        });
        previewCssProvider.load_from_string(previewCss);
    };

    return { widget: rightBox, render };
}
