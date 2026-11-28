/*
 * Adwita Square - Live Video Wallpaper Manager
 * Manages the video wallpaper renderer subprocess and Clutter crossfade transitions.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export const WALLPAPER_TRANSITION_DURATION = 1800;

export class LiveWallpaperManager {
    constructor(extensionPath) {
        this._extensionPath = extensionPath;
        this._currentProcess = null;
        this._currentVideoPath = null;
        this._mapId = 0;
        this._clutterClones = [];
        this._managedWindows = new Set();
        this._fadingItems = [];
        this._fadeTimers = new Set();
        this._useTransition = true;
    }

    start(videoPath, useTransition = true) {
        if (!videoPath || !GLib.file_test(videoPath, GLib.FileTest.EXISTS))
            return;
        if (this._currentVideoPath === videoPath && this._currentProcess)
            return;

        this._useTransition = useTransition;

        if (this._fadingItems.length > 0) {
            this._cleanupItems(this._fadingItems);
            this._fadingItems = [];
        }

        if (this._clutterClones.length > 0 || this._currentProcess) {
            const previousItem = {
                clones: [...this._clutterClones],
                windows: new Set(this._managedWindows),
                process: this._currentProcess,
            };
            if (useTransition)
                this._fadingItems.push(previousItem);
            else
                this._cleanupItems([previousItem]);

            this._clutterClones = [];
            this._managedWindows = new Set();
            this._currentProcess = null;
        }

        this._currentVideoPath = videoPath;
        this._setupWindowListener();

        const rendererScript = GLib.build_filenamev([
            this._extensionPath,
            'prefs',
            'videoWallpaperRenderer.js',
        ]);
        try {
            this._currentProcess = new Gio.Subprocess({
                argv: ['gjs', '-m', rendererScript, videoPath],
                flags: Gio.SubprocessFlags.NONE,
            });
            this._currentProcess.init(null);
        } catch (e) {
            console.warn('[adwita-square] Could not launch video wallpaper renderer:', e);
        }
    }

    stop(useTransition = true) {
        if (this._mapId) {
            global.window_manager.disconnect(this._mapId);
            this._mapId = 0;
        }

        if (!useTransition) {
            for (const timerId of this._fadeTimers)
                GLib.Source.remove(timerId);
            this._fadeTimers.clear();
        }

        if (this._fadingItems.length > 0) {
            this._cleanupItems(this._fadingItems);
            this._fadingItems = [];
        }

        if (this._clutterClones.length > 0 && useTransition) {
            const item = {
                clones: [...this._clutterClones],
                windows: new Set(this._managedWindows),
                process: this._currentProcess,
            };
            this._clutterClones = [];
            this._managedWindows = new Set();
            this._currentProcess = null;
            this._currentVideoPath = null;

            this._fadeOutAndCleanup(item);
            return;
        }

        this._cleanupItems([{
            clones: this._clutterClones,
            windows: this._managedWindows,
            process: this._currentProcess,
        }]);

        this._clutterClones = [];
        this._managedWindows.clear();
        this._currentProcess = null;
        this._currentVideoPath = null;
    }

    _setupWindowListener() {
        if (this._mapId)
            return;

        this._mapId = global.window_manager.connect_after('map', (_wm, windowActor) => {
            const window = windowActor.get_meta_window();
            if (!window)
                return;

            const title = window.get_title();
            if (title && title.startsWith('@adwita-square-live-wallpaper!'))
                this._manageWallpaperWindow(window, windowActor);
        });
    }

    _manageWallpaperWindow(window, windowActor) {
        window.skip_taskbar = true;
        window.lower();
        windowActor.opacity = 0;

        const bgGroup = Main.layoutManager._backgroundGroup;
        if (bgGroup) {
            const clone = new Clutter.Clone({
                source: windowActor,
                x_expand: true,
                y_expand: true,
            });

            const topFadingClone = this._findTopFadingClone(bgGroup);
            if (topFadingClone && this._useTransition) {
                clone.opacity = 255;
                bgGroup.insert_child_below(clone, topFadingClone);
                this._clutterClones.push(clone);

                const itemsToFade = [...this._fadingItems];
                this._fadingItems = [];
                for (const item of itemsToFade)
                    this._fadeOutAndCleanup(item);
            } else if (this._useTransition) {
                clone.opacity = 0;
                bgGroup.add_child(clone);
                this._clutterClones.push(clone);
                clone.ease({
                    opacity: 255,
                    duration: WALLPAPER_TRANSITION_DURATION,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
            } else {
                clone.opacity = 255;
                bgGroup.add_child(clone);
                this._clutterClones.push(clone);
            }
        }

        this._managedWindows.add(window);
    }

    _findTopFadingClone(bgGroup) {
        for (const item of this._fadingItems) {
            for (const clone of item.clones) {
                if (clone && clone.get_parent() === bgGroup)
                    return clone;
            }
        }
        return null;
    }

    _fadeOutAndCleanup(item) {
        for (const clone of item.clones) {
            clone.ease({
                opacity: 0,
                duration: WALLPAPER_TRANSITION_DURATION,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => clone.destroy(),
            });
        }

        const timerId = GLib.timeout_add(
            GLib.PRIORITY_DEFAULT,
            WALLPAPER_TRANSITION_DURATION + 100,
            () => {
                this._fadeTimers.delete(timerId);
                for (const win of item.windows)
                    win.delete(global.get_current_time());
                item.windows.clear();
                if (item.process)
                    item.process.force_exit();
                return GLib.SOURCE_REMOVE;
            }
        );
        this._fadeTimers.add(timerId);
    }

    _cleanupItems(items) {
        for (const item of items) {
            for (const clone of item.clones)
                clone.destroy();
            for (const win of item.windows)
                win.delete(global.get_current_time());
            if (item.process)
                item.process.force_exit();
        }
    }
}
