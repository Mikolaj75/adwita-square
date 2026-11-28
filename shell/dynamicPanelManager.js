/*
 * Adwita Square - Dynamic Panel Manager
 * Adapts the GNOME Shell top panel when a window is maximized.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Meta from 'gi://Meta';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class DynamicPanelManager {
    constructor(settings) {
        this._settings = settings;
        this._isMaximized = false;
        this._globalSignals = [];
        this._trackedWindows = new Map();
        this._defaultPanelConfig = null;
        this._panelBlurManager = null;
        this._checkId = 0;
    }

    enable(panelBlurManager = null) {
        this._panelBlurManager = panelBlurManager;

        this._connectGlobal(global.display, 'window-created', (_d, metaWindow) => {
            this._trackWindow(metaWindow);
            this._queueCheck();
        });
        this._connectGlobal(global.display, 'restacked', () => this._queueCheck());
        this._connectGlobal(global.display, 'in-fullscreen-changed', () => this._queueCheck());

        this._connectGlobal(global.window_manager, 'switch-workspace', () => this._queueCheck());
        this._connectGlobal(global.window_manager, 'size-change', () => this._queueCheck());

        this._connectGlobal(Main.overview, 'showing', () => {
            if (this._isMaximized)
                this._restoreDefaultStyle();
        });
        this._connectGlobal(Main.overview, 'hiding', () => this._queueCheck());

        this._trackExistingWindows();
        this._queueCheck();
    }

    disable() {
        if (this._checkId) {
            GLib.Source.remove(this._checkId);
            this._checkId = 0;
        }

        for (const { obj, id } of this._globalSignals)
            obj.disconnect(id);
        this._globalSignals = [];

        for (const metaWindow of Array.from(this._trackedWindows.keys()))
            this._untrackWindow(metaWindow, false);
        this._trackedWindows.clear();

        this._isMaximized = false;
        this._restoreDefaultStyle();
        this._panelBlurManager = null;
    }

    updateConfig(panelConfig) {
        this._defaultPanelConfig = panelConfig;
        if (this._isMaximized)
            this._applyMaximizedStyle();
        else
            this._restoreDefaultStyle();
        this._queueCheck();
    }

    setPanelBlurManager(manager) {
        this._panelBlurManager = manager;
    }

    _connectGlobal(obj, signal, callback) {
        if (!obj)
            return;
        const id = obj.connect(signal, callback);
        this._globalSignals.push({ obj, id });
    }

    _trackExistingWindows() {
        const nWorkspaces = global.workspace_manager.get_n_workspaces();
        for (let i = 0; i < nWorkspaces; i++) {
            const ws = global.workspace_manager.get_workspace_by_index(i);
            if (!ws)
                continue;
            for (const metaWindow of ws.list_windows())
                this._trackWindow(metaWindow);
        }
    }

    _trackWindow(metaWindow) {
        if (!metaWindow || this._trackedWindows.has(metaWindow))
            return;

        const signalIds = [
            metaWindow.connect('notify::maximized-horizontally', () => this._queueCheck()),
            metaWindow.connect('notify::maximized-vertically', () => this._queueCheck()),
            metaWindow.connect('notify::minimized', () => this._queueCheck()),
            metaWindow.connect('workspace-changed', () => this._queueCheck()),
            metaWindow.connect('unmanaged', () => this._untrackWindow(metaWindow, true)),
        ];

        this._trackedWindows.set(metaWindow, signalIds);
    }

    _untrackWindow(metaWindow, requeue) {
        const signalIds = this._trackedWindows.get(metaWindow);
        if (!signalIds)
            return;

        for (const id of signalIds)
            metaWindow.disconnect(id);

        this._trackedWindows.delete(metaWindow);
        if (requeue)
            this._queueCheck();
    }

    _queueCheck() {
        if (this._checkId) {
            GLib.Source.remove(this._checkId);
            this._checkId = 0;
        }
        this._checkId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._checkId = 0;
            this._checkMaximizedState();
            return GLib.SOURCE_REMOVE;
        });
    }

    _checkMaximizedState() {
        if (!this._settings)
            return;

        const dynamicEnabled = this._settings.get_boolean('dynamic-panel-maximized');
        if (!dynamicEnabled || Main.overview.visible) {
            if (this._isMaximized) {
                this._isMaximized = false;
                this._restoreDefaultStyle();
            }
            return;
        }

        const activeWorkspace = global.workspace_manager.get_active_workspace();
        if (!activeWorkspace)
            return;

        let hasMaximized = false;
        for (const metaWindow of activeWorkspace.list_windows()) {
            if (!metaWindow || metaWindow.minimized || metaWindow.is_hidden())
                continue;
            if (!metaWindow.is_on_primary_monitor())
                continue;
            if (metaWindow.get_window_type() !== Meta.WindowType.NORMAL)
                continue;

            if (metaWindow.maximized_horizontally && metaWindow.maximized_vertically) {
                hasMaximized = true;
                break;
            }
        }

        if (hasMaximized !== this._isMaximized) {
            this._isMaximized = hasMaximized;
            if (hasMaximized)
                this._applyMaximizedStyle();
            else
                this._restoreDefaultStyle();
        }
    }

    _applyMaximizedStyle() {
        const variant = this._settings ? (this._settings.get_string('theme-variant') || 'dark') : 'dark';
        const isDark = variant === 'dark';

        if (isDark) {
            Main.panel.set_style(
                'background-color: #000000; box-shadow: inset 0 -1px 0 0 rgba(255, 255, 255, 0.08);'
            );
            Main.panel.add_style_class_name('adwita-square-panel-maximized-dark');
            Main.panel.remove_style_class_name('adwita-square-panel-maximized-light');
        } else {
            Main.panel.set_style(
                'background-color: #ffffff; box-shadow: inset 0 -1px 0 0 rgba(0, 0, 0, 0.08);'
            );
            Main.panel.add_style_class_name('adwita-square-panel-maximized-light');
            Main.panel.remove_style_class_name('adwita-square-panel-maximized-dark');
        }

        if (this._panelBlurManager)
            this._panelBlurManager.setSuppressed(true);
    }

    _restoreDefaultStyle() {
        Main.panel.remove_style_class_name('adwita-square-panel-maximized-dark');
        Main.panel.remove_style_class_name('adwita-square-panel-maximized-light');

        if (this._defaultPanelConfig) {
            Main.panel.set_style(
                `background-color: ${this._defaultPanelConfig.panelBgColor}; ` +
                `box-shadow: ${this._defaultPanelConfig.panelShadow};`
            );
        }

        if (this._panelBlurManager)
            this._panelBlurManager.setSuppressed(false);
    }
}
