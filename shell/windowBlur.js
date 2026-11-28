/*
 * Adwita Square - Window Blur Manager
 * Applies background blur behind transparent GTK application windows.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Meta from 'gi://Meta';
import GLib from 'gi://GLib';

export class WindowBlurManager {
    constructor(settings) {
        this._settings = settings;
        this._trackedWindows = new Map();
        this._windowCreatedId = 0;
        this._settingsBlurId = 0;
        this._pendingIdleIds = new Set();
    }

    enable() {
        this._windowCreatedId = global.display.connect('window-created', (_display, metaWindow) => {
            this._trackWindow(metaWindow);
        });

        this._settingsBlurId = this._settings.connect('changed::blur', () => {
            this._onBlurSettingChanged();
        });

        this._trackExistingWindows();
    }

    disable() {
        for (const idleId of this._pendingIdleIds)
            GLib.Source.remove(idleId);
        this._pendingIdleIds.clear();

        if (this._windowCreatedId) {
            global.display.disconnect(this._windowCreatedId);
            this._windowCreatedId = 0;
        }

        if (this._settingsBlurId) {
            this._settings.disconnect(this._settingsBlurId);
            this._settingsBlurId = 0;
        }

        for (const metaWindow of Array.from(this._trackedWindows.keys()))
            this._untrackWindow(metaWindow);
        this._trackedWindows.clear();
    }

    _getBlurRadius() {
        return Math.max(0, Math.min(50, this._settings.get_int('blur')));
    }

    _onBlurSettingChanged() {
        const radius = this._getBlurRadius();
        for (const [metaWindow, data] of this._trackedWindows.entries()) {
            if (radius > 0) {
                if (data.blurEffect) {
                    data.blurEffect.radius = Math.max(1, Math.round(radius));
                    if (data.blurActor)
                        data.blurActor.visible = true;
                } else {
                    this._createBlur(metaWindow, data);
                }
            } else if (data.blurActor) {
                data.blurActor.visible = false;
            }
        }
    }

    _trackExistingWindows() {
        const nWorkspaces = global.workspace_manager.get_n_workspaces();
        for (let i = 0; i < nWorkspaces; i++) {
            const ws = global.workspace_manager.get_workspace_by_index(i);
            if (!ws)
                continue;
            for (const win of ws.list_windows())
                this._trackWindow(win);
        }
    }

    _isEligible(metaWindow) {
        if (!metaWindow || metaWindow.unmanaged)
            return false;
        const type = metaWindow.get_window_type();
        return type === Meta.WindowType.NORMAL ||
            type === Meta.WindowType.DIALOG ||
            type === Meta.WindowType.MODAL_DIALOG;
    }

    _trackWindow(metaWindow) {
        if (!this._isEligible(metaWindow) || this._trackedWindows.has(metaWindow))
            return;

        const data = {
            blurActor: null,
            blurEffect: null,
            signalIds: [],
        };
        this._trackedWindows.set(metaWindow, data);

        const unmanagedId = metaWindow.connect('unmanaging', () => {
            this._untrackWindow(metaWindow);
        });
        data.signalIds.push({ obj: metaWindow, id: unmanagedId });

        const setupIfReady = () => {
            if (!this._trackedWindows.has(metaWindow) || data.blurActor)
                return;
            const actor = metaWindow.get_compositor_private();
            if (actor)
                this._setupWindowBlur(metaWindow, data, actor);
        };

        const shownId = metaWindow.connect('shown', setupIfReady);
        data.signalIds.push({ obj: metaWindow, id: shownId });

        const windowActor = metaWindow.get_compositor_private();
        if (windowActor) {
            this._setupWindowBlur(metaWindow, data, windowActor);
        } else {
            const idleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._pendingIdleIds.delete(idleId);
                setupIfReady();
                return GLib.SOURCE_REMOVE;
            });
            this._pendingIdleIds.add(idleId);
        }
    }

    _setupWindowBlur(metaWindow, data, windowActor) {
        if (data.blurActor)
            return;

        this._createBlur(metaWindow, data, windowActor);

        const updateGeom = () => this._updateGeometry(metaWindow, data);
        data.signalIds.push({
            obj: metaWindow,
            id: metaWindow.connect('size-changed', updateGeom),
        });
        data.signalIds.push({
            obj: metaWindow,
            id: metaWindow.connect('position-changed', updateGeom),
        });
        data.signalIds.push({
            obj: windowActor,
            id: windowActor.connect('child-added', () => {
                if (data.blurActor && data.blurActor.get_parent() === windowActor)
                    windowActor.set_child_below_sibling(data.blurActor, null);
            }),
        });

        if (this._getBlurRadius() === 0 && data.blurActor)
            data.blurActor.visible = false;
    }

    _createBlur(metaWindow, data, windowActor) {
        const actor = windowActor || metaWindow.get_compositor_private();
        if (!actor || data.blurActor)
            return;

        const radius = this._getBlurRadius();

        const blurActor = new Clutter.Actor({
            name: 'adwita-square-window-blur',
            reactive: false,
            clip_to_allocation: true,
        });

        const blurEffect = new Shell.BlurEffect({
            mode: Shell.BlurMode.BACKGROUND,
            radius: Math.max(1, Math.round(radius > 0 ? radius : 10)),
        });
        blurActor.add_effect(blurEffect);

        data.blurActor = blurActor;
        data.blurEffect = blurEffect;

        this._updateGeometry(metaWindow, data);
        actor.insert_child_at_index(blurActor, 0);

        if (radius === 0)
            blurActor.visible = false;
    }

    _updateGeometry(metaWindow, data) {
        if (!data.blurActor || !metaWindow)
            return;

        const frame = metaWindow.get_frame_rect();
        const buffer = metaWindow.get_buffer_rect();

        const x = Math.max(0, frame.x - buffer.x);
        const y = Math.max(0, frame.y - buffer.y);
        const width = Math.max(1, frame.width);
        const height = Math.max(1, frame.height);

        data.blurActor.set_position(x, y);
        data.blurActor.set_size(width, height);
        data.blurActor.set_clip_to_allocation(true);
        data.blurActor.set_clip(0, 0, width, height);
    }

    _untrackWindow(metaWindow) {
        const data = this._trackedWindows.get(metaWindow);
        if (!data)
            return;

        for (const { obj, id } of data.signalIds)
            obj.disconnect(id);
        data.signalIds = [];

        if (data.blurActor) {
            data.blurActor.destroy();
            data.blurActor = null;
            data.blurEffect = null;
        }

        this._trackedWindows.delete(metaWindow);
    }
}
