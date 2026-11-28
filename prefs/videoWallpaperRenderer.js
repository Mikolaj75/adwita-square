#!/usr/bin/env -S gjs -m
/*
 * Adwita Square - Live Wallpaper Renderer
 * GTK4 hardware-accelerated video wallpaper player.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Gtk from 'gi://Gtk?version=4.0';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const VIDEO_WALLPAPER_APP_ID = 'eu.gmobile.adwitasquare.livewallpaper';

const app = new Gtk.Application({
    application_id: VIDEO_WALLPAPER_APP_ID,
    flags: Gio.ApplicationFlags.HANDLES_COMMAND_LINE,
});

let currentVideoPath = '';
let activeWindows = [];
let activeMediaFiles = [];

function setupWindows(videoPath) {
    if (!videoPath || !GLib.file_test(videoPath, GLib.FileTest.EXISTS))
        return;

    if (activeWindows.length > 0 && currentVideoPath === videoPath)
        return;

    currentVideoPath = videoPath;

    for (const win of activeWindows)
        win.destroy();
    activeWindows = [];
    activeMediaFiles = [];

    const display = Gdk.Display.get_default();
    const monitors = display ? [...display.get_monitors()] : [];
    const videoFile = Gio.File.new_for_path(videoPath);
    const monitorsList = monitors.length > 0 ? monitors : [null];

    monitorsList.forEach((monitor, idx) => {
        const win = new Gtk.Window({
            application: app,
            title: `@adwita-square-live-wallpaper!${idx}`,
            decorated: false,
            can_focus: false,
            focus_on_click: false,
        });

        if (monitor) {
            const geom = monitor.get_geometry();
            win.set_default_size(geom.width, geom.height);
        } else {
            win.set_default_size(1920, 1080);
        }

        const mediaFile = Gtk.MediaFile.new_for_file(videoFile);
        mediaFile.set_loop(true);
        mediaFile.set_muted(true);
        mediaFile.play();
        activeMediaFiles.push(mediaFile);

        const picture = new Gtk.Picture({
            paintable: mediaFile,
            hexpand: true,
            vexpand: true,
            can_shrink: true,
            content_fit: Gtk.ContentFit.COVER,
        });

        win.set_child(picture);
        win.present();
        activeWindows.push(win);
    });
}

app.connect('activate', () => {
    if (currentVideoPath)
        setupWindows(currentVideoPath);
});

app.connect('command-line', (_appInstance, commandLine) => {
    const argv = commandLine.get_arguments();
    if (argv.length > 1) {
        setupWindows(argv[1]);
        commandLine.set_exit_status(0);
        return;
    }
    commandLine.set_exit_status(1);
});

export function runVideoWallpaperRenderer(argv = []) {
    currentVideoPath = argv[0] || '';
    return app.run([import.meta.url, ...argv]);
}

if (typeof ARGV !== 'undefined' && Array.isArray(ARGV) && ARGV.length > 0)
    runVideoWallpaperRenderer(ARGV);
