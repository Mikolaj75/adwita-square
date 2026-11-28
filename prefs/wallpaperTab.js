/*
 * Adwita Square - Wallpaper Preferences Tab
 * Wallpaper slideshow rotation, video backgrounds, and folder thumbnail gallery.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';
import * as WallpaperManager from '../lib/wallpaperManager.js';
import {
    createCard,
    createIconButton,
    createTabBox,
    createWrappedLabel,
} from './uiHelpers.js';

export function buildWallpaperTab(ctx) {
    const { settings, bgSettings, window } = ctx;
    const container = createTabBox();

    let wallpaperIdleId = 0;
    let wallpaperLoadGeneration = 0;
    let wallpapersLoaded = false;
    let lastLoadedFolder = '';
    let wallpaperCardsList = [];
    let currentColumns = 0;
    let currentCardHeight = 84;

    // 1. Refresh interval and rotation switches card
    const refreshCard = createCard(10, 6);

    const refreshHeaderBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        margin_start: 14,
        margin_end: 14,
        margin_top: 12,
    });
    refreshHeaderBox.append(new Gtk.Label({
        label: '<b>Refresh</b>',
        use_markup: true,
        xalign: 0,
        hexpand: true,
        css_classes: ['heading'],
    }));

    const currentInterval = settings.get_int('wallpaper-interval');
    const currentPreset = WallpaperManager.getIntervalPresetByIndex(
        WallpaperManager.getIntervalIndex(currentInterval)
    );

    const refreshValueLabel = new Gtk.Label({
        label: `<span color="#3584e4" weight="bold">${currentPreset.text}</span>`,
        use_markup: true,
        xalign: 1,
        css_classes: ['accent-label'],
    });
    refreshHeaderBox.append(refreshValueLabel);
    refreshCard.append(refreshHeaderBox);

    const scaleBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 4,
        margin_start: 14,
        margin_end: 14,
        margin_bottom: 8,
    });
    const refreshScale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 5, 1);
    refreshScale.set_draw_value(false);
    refreshScale.set_round_digits(0);
    refreshScale.set_value(WallpaperManager.getIntervalIndex(currentInterval));

    for (let i = 0; i < WallpaperManager.INTERVAL_PRESETS.length; i++)
        refreshScale.add_mark(i, Gtk.PositionType.BOTTOM, WallpaperManager.INTERVAL_PRESETS[i].label);

    refreshScale.connect('value-changed', () => {
        const preset = WallpaperManager.getIntervalPresetByIndex(Math.round(refreshScale.get_value()));
        refreshValueLabel.set_markup(`<span color="#3584e4" weight="bold">${preset.text}</span>`);
        settings.set_int('wallpaper-interval', preset.value);
    });
    scaleBox.append(refreshScale);
    refreshCard.append(scaleBox);
    refreshCard.append(new Gtk.Separator({ orientation: Gtk.Orientation.HORIZONTAL }));

    refreshCard.append(_buildSwitchRow(
        settings,
        'wallpaper-change-on-login',
        'Change on login',
        'Automatically changes the wallpaper when the session starts'
    ));

    refreshCard.append(_buildSwitchRow(
        settings,
        'wallpaper-transition',
        'Smooth wallpaper crossfade',
        'Smoothly crossfades from the old wallpaper to the new one using transparency'
    ));

    const changeNowRow = new Adw.ActionRow({
        title: 'Wallpaper rotation',
        subtitle: 'Randomly changes wallpaper from the selected folder',
        title_lines: 0,
        subtitle_lines: 0,
    });
    const randomSwitch = new Gtk.Switch({
        active: settings.get_boolean('wallpaper-random'),
        valign: Gtk.Align.CENTER,
        tooltip_text: 'Random order',
    });
    randomSwitch.connect('notify::active', () => {
        settings.set_boolean('wallpaper-random', randomSwitch.get_active());
    });
    changeNowRow.add_suffix(new Gtk.Label({
        label: 'Randomize:',
        css_classes: ['dim-label'],
        valign: Gtk.Align.CENTER,
    }));
    changeNowRow.add_suffix(randomSwitch);
    refreshCard.append(changeNowRow);

    const nextBtnBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        margin_start: 14,
        margin_end: 14,
        margin_top: 2,
        margin_bottom: 8,
    });
    const nextBtn = createIconButton({
        iconName: 'media-playlist-shuffle-symbolic',
        label: 'Change wallpaper now',
        cssClasses: ['suggested-action'],
    });
    nextBtn.set_valign(Gtk.Align.CENTER);
    nextBtn.set_hexpand(true);
    nextBtnBox.append(nextBtn);
    refreshCard.append(nextBtnBox);
    container.append(refreshCard);

    // 2. Folder picker & thumbnail gallery card
    const wallpaperCard = createCard(12, 8);

    const wpHeaderBox = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 12,
        margin_start: 14,
        margin_end: 14,
        margin_top: 14,
    });
    const wpTitleBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
    });
    wpTitleBox.append(new Gtk.Label({
        label: '<b>Background</b>',
        use_markup: true,
        xalign: 0,
        css_classes: ['heading'],
    }));
    wpTitleBox.append(createWrappedLabel(
        'Load wallpapers from a selected folder (supports images, MP4/WEBM videos, and animated WebP)',
        ['dim-label', 'caption']
    ));
    wpHeaderBox.append(wpTitleBox);

    const addFolderBtn = new Gtk.Button({
        label: '+ Add folder...',
        css_classes: ['suggested-action'],
        valign: Gtk.Align.CENTER,
    });
    wpHeaderBox.append(addFolderBtn);
    wallpaperCard.append(wpHeaderBox);

    const folderInfoBar = new Gtk.Box({
        orientation: Gtk.Orientation.HORIZONTAL,
        spacing: 8,
        margin_start: 14,
        margin_end: 14,
        margin_top: 4,
        margin_bottom: 4,
    });
    const folderIcon = new Gtk.Image({
        icon_name: 'folder-symbolic',
        pixel_size: 16,
        css_classes: ['dim-label'],
    });
    const folderPathLabel = new Gtk.Label({
        label: 'No folder selected',
        xalign: 0,
        hexpand: true,
        ellipsize: Pango.EllipsizeMode.END,
        css_classes: ['dim-label', 'caption'],
    });
    const refreshFolderBtn = new Gtk.Button({
        icon_name: 'view-refresh-symbolic',
        tooltip_text: 'Refresh folder',
        css_classes: ['flat', 'circular'],
        valign: Gtk.Align.CENTER,
    });
    folderInfoBar.append(folderIcon);
    folderInfoBar.append(folderPathLabel);
    folderInfoBar.append(refreshFolderBtn);
    wallpaperCard.append(folderInfoBar);

    const flowBox = new Gtk.FlowBox({
        selection_mode: Gtk.SelectionMode.NONE,
        homogeneous: true,
        min_children_per_line: 1,
        max_children_per_line: 3,
        column_spacing: 12,
        row_spacing: 12,
        hexpand: true,
        margin_start: 10,
        margin_end: 10,
        margin_top: 8,
        margin_bottom: 12,
    });
    wallpaperCard.append(flowBox);

    const updateFlowBoxColumns = () => {
        const width = flowBox.get_width();
        if (width <= 0)
            return;

        let targetCols = 3;
        if (width < 240)
            targetCols = 1;
        else if (width < 380)
            targetCols = 2;

        const usableWidth = Math.max(80, width - 20 - (targetCols - 1) * 12);
        const colWidth = Math.floor(usableWidth / targetCols);
        const targetHeight = Math.max(60, Math.min(130, Math.round(colWidth / 1.5)));

        const numItems = wallpaperCardsList.length;
        const effectiveMin = Math.min(targetCols, numItems > 0 ? numItems : 1);

        if (currentColumns !== targetCols || flowBox.get_min_children_per_line() !== effectiveMin) {
            currentColumns = targetCols;
            flowBox.set_min_children_per_line(effectiveMin);
            flowBox.set_max_children_per_line(targetCols);
        }

        if (currentCardHeight !== targetHeight) {
            currentCardHeight = targetHeight;
            for (const card of wallpaperCardsList)
                card.set_size_request(-1, targetHeight);
        }
    };

    const flowBoxTickId = flowBox.add_tick_callback(() => {
        updateFlowBoxColumns();
        return GLib.SOURCE_CONTINUE;
    });

    const emptyStateBox = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 8,
        halign: Gtk.Align.CENTER,
        valign: Gtk.Align.CENTER,
        margin_top: 24,
        margin_bottom: 24,
    });
    emptyStateBox.append(new Gtk.Image({
        icon_name: 'folder-pictures-symbolic',
        pixel_size: 48,
        css_classes: ['dim-label'],
    }));
    const emptyLabel = new Gtk.Label({
        label: '<b>No wallpaper folder selected</b>\nClick "+ Add folder..." to load wallpapers (JPG, PNG, WebP, MP4, WEBM).',
        use_markup: true,
        justify: Gtk.Justification.CENTER,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD,
        natural_wrap_mode: Gtk.NaturalWrapMode.NONE,
        css_classes: ['dim-label'],
    });
    emptyStateBox.append(emptyLabel);
    wallpaperCard.append(emptyStateBox);
    container.append(wallpaperCard);

    const loadWallpapersFromFolder = (folderPath) => {
        if (wallpaperIdleId) {
            GLib.Source.remove(wallpaperIdleId);
            wallpaperIdleId = 0;
        }

        wallpaperCardsList = [];
        currentColumns = 0;

        let child = flowBox.get_first_child();
        while (child) {
            const next = child.get_next_sibling();
            flowBox.remove(child);
            child = next;
        }

        wallpapersLoaded = true;
        lastLoadedFolder = folderPath;

        if (!folderPath || !GLib.file_test(folderPath, GLib.FileTest.IS_DIR)) {
            folderPathLabel.set_text('No folder selected');
            emptyStateBox.visible = true;
            flowBox.visible = false;
            return;
        }

        folderPathLabel.set_text(folderPath);
        const items = WallpaperManager.scanWallpaperFolder(folderPath);

        if (items.length === 0) {
            emptyLabel.set_markup(
                '<b>Folder contains no supported wallpapers</b>\nAdd image files (JPG, PNG, WebP) or video files (MP4, WEBM).'
            );
            emptyStateBox.visible = true;
            flowBox.visible = false;
            return;
        }

        emptyStateBox.visible = false;
        flowBox.visible = true;

        const currentActivePath = settings.get_string('wallpaper-current-path');
        const systemUri = bgSettings ? bgSettings.get_string('picture-uri') : '';

        let itemIdx = 0;
        const currentGen = ++wallpaperLoadGeneration;

        const createCardForItem = (item) => {
            const isCurrent = (currentActivePath && currentActivePath === item.path) ||
                (!currentActivePath && systemUri && (systemUri.endsWith(item.name) || systemUri === item.uri));

            const card = new Gtk.Box({
                orientation: Gtk.Orientation.VERTICAL,
                css_classes: ['card', 'wallpaper-thumbnail-card'],
                hexpand: true,
                vexpand: false,
                overflow: Gtk.Overflow.HIDDEN,
            });
            card.set_size_request(-1, currentCardHeight);
            card.set_cursor_from_name('pointer');
            wallpaperCardsList.push(card);

            const overlay = new Gtk.Overlay({ hexpand: true, vexpand: true });
            card.append(overlay);

            const thumbPath = WallpaperManager.getThumbnailForFile(item.path, item.isVideo);
            const picture = new Gtk.Picture({
                content_fit: Gtk.ContentFit.COVER,
                can_shrink: true,
            });
            if (thumbPath && GLib.file_test(thumbPath, GLib.FileTest.EXISTS)) {
                try {
                    const pixbuf = GdkPixbuf.Pixbuf.new_from_file_at_scale(thumbPath, 240, 160, true);
                    if (pixbuf)
                        picture.set_paintable(Gdk.Texture.new_for_pixbuf(pixbuf));
                    else
                        picture.set_filename(thumbPath);
                } catch (_) {
                    picture.set_filename(thumbPath);
                }
            }
            overlay.set_child(picture);

            if (item.isVideo) {
                const ext = GLib.path_get_basename(item.path).split('.').pop().toUpperCase();
                const badgeBox = new Gtk.Box({
                    orientation: Gtk.Orientation.HORIZONTAL,
                    spacing: 3,
                    halign: Gtk.Align.START,
                    valign: Gtk.Align.START,
                    margin_start: 4,
                    margin_top: 4,
                    css_classes: ['wallpaper-video-badge'],
                });
                badgeBox.append(new Gtk.Image({
                    icon_name: 'media-playback-start-symbolic',
                    pixel_size: 10,
                }));
                badgeBox.append(new Gtk.Label({ label: ext, css_classes: ['caption'] }));
                overlay.add_overlay(badgeBox);
            }

            const closeBtn = new Gtk.Button({
                icon_name: 'window-close-symbolic',
                halign: Gtk.Align.END,
                valign: Gtk.Align.START,
                margin_end: 4,
                margin_top: 4,
                css_classes: ['flat', 'circular', 'wallpaper-close-btn'],
                tooltip_text: 'Move file to trash',
            });
            closeBtn.connect('clicked', () => {
                try {
                    Gio.File.new_for_path(item.path).trash(null);
                    window.add_toast(new Adw.Toast({
                        title: `Moved to trash: ${item.name}`,
                        timeout: 3,
                    }));
                    loadWallpapersFromFolder(settings.get_string('wallpaper-folder'));
                } catch (e) {
                    console.warn('[adwita-square] Error moving wallpaper to trash:', e);
                }
            });
            overlay.add_overlay(closeBtn);

            if (isCurrent) {
                const checkBadge = new Gtk.Box({
                    halign: Gtk.Align.END,
                    valign: Gtk.Align.END,
                    margin_end: 4,
                    margin_bottom: 4,
                    css_classes: ['wallpaper-check-badge'],
                });
                checkBadge.append(new Gtk.Image({
                    icon_name: 'object-select-symbolic',
                    pixel_size: 11,
                }));
                overlay.add_overlay(checkBadge);
                card.add_css_class('wallpaper-card-active');
            }

            const clickGesture = new Gtk.GestureClick();
            clickGesture.connect('pressed', () => {
                if (WallpaperManager.applyWallpaper(item.path, settings, bgSettings)) {
                    loadWallpapersFromFolder(settings.get_string('wallpaper-folder'));
                    window.add_toast(new Adw.Toast({
                        title: `Applied wallpaper: ${item.name}`,
                        timeout: 3,
                    }));
                }
            });
            card.add_controller(clickGesture);
            flowBox.append(card);
        };

        wallpaperIdleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            if (currentGen !== wallpaperLoadGeneration) {
                wallpaperIdleId = 0;
                return GLib.SOURCE_REMOVE;
            }
            const batchEnd = Math.min(itemIdx + 3, items.length);
            for (; itemIdx < batchEnd; itemIdx++)
                createCardForItem(items[itemIdx]);
            updateFlowBoxColumns();
            if (itemIdx >= items.length) {
                wallpaperIdleId = 0;
                return GLib.SOURCE_REMOVE;
            }
            return GLib.SOURCE_CONTINUE;
        });
    };

    addFolderBtn.connect('clicked', () => {
        const dlg = new Gtk.FileDialog({ title: 'Select Wallpaper Folder' });
        dlg.select_folder(window, null, (_source, res) => {
            try {
                const folder = dlg.select_folder_finish(res);
                const path = folder?.get_path();
                if (path) {
                    settings.set_string('wallpaper-folder', path);
                    loadWallpapersFromFolder(path);
                }
            } catch (_) {
                // Dialog cancelled by user
            }
        });
    });

    refreshFolderBtn.connect('clicked', () => {
        loadWallpapersFromFolder(settings.get_string('wallpaper-folder'));
        window.add_toast(new Adw.Toast({ title: 'Wallpaper list refreshed', timeout: 2 }));
    });

    nextBtn.connect('clicked', () => {
        const folder = settings.get_string('wallpaper-folder');
        if (!folder) {
            window.add_toast(new Adw.Toast({ title: 'Please select a wallpaper folder first', timeout: 3 }));
            return;
        }
        const isRandom = settings.get_boolean('wallpaper-random');
        const currentPath = settings.get_string('wallpaper-current-path');
        const next = WallpaperManager.getNextWallpaperPath(folder, currentPath, isRandom);
        if (next) {
            WallpaperManager.applyWallpaper(next, settings, bgSettings);
            loadWallpapersFromFolder(folder);
            window.add_toast(new Adw.Toast({
                title: `Selected new wallpaper: ${GLib.path_get_basename(next)}`,
                timeout: 3,
            }));
        }
    });

    const initialFolder = settings.get_string('wallpaper-folder');
    if (initialFolder && GLib.file_test(initialFolder, GLib.FileTest.IS_DIR))
        folderPathLabel.set_text(initialFolder);

    ctx.onDestroy(() => {
        flowBox.remove_tick_callback(flowBoxTickId);
        if (wallpaperIdleId) {
            GLib.Source.remove(wallpaperIdleId);
            wallpaperIdleId = 0;
        }
    });

    return {
        widget: container,
        onTabActivated: () => {
            const curFolder = settings.get_string('wallpaper-folder');
            if (!wallpapersLoaded || lastLoadedFolder !== curFolder)
                loadWallpapersFromFolder(curFolder);
        },
    };
}

function _buildSwitchRow(settings, key, title, subtitle) {
    const row = new Adw.ActionRow({
        title,
        subtitle,
        title_lines: 0,
        subtitle_lines: 0,
    });
    const sw = new Gtk.Switch({
        active: settings.get_boolean(key),
        valign: Gtk.Align.CENTER,
    });
    sw.connect('notify::active', () => {
        settings.set_boolean(key, sw.get_active());
    });
    row.add_suffix(sw);
    row.set_activatable_widget(sw);
    return row;
}
