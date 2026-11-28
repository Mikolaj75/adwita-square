/*
 * Adwita Square - Color Utilities & Wallpaper Accent Extraction
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const ACCENT_PRESETS = {
    blue: { name: 'Blue', hex: '#3584e4' },
    teal: { name: 'Teal', hex: '#2190a4' },
    green: { name: 'Green', hex: '#3a944a' },
    yellow: { name: 'Yellow', hex: '#c88800' },
    orange: { name: 'Orange', hex: '#ed5b00' },
    red: { name: 'Red', hex: '#e01b24' },
    pink: { name: 'Pink', hex: '#d56199' },
    purple: { name: 'Purple', hex: '#9141ac' },
    slate: { name: 'Slate', hex: '#6f8396' },
};

const PRESET_HUES = {
    blue: 213,
    teal: 189,
    green: 131,
    yellow: 41,
    orange: 23,
    red: 357,
    pink: 331,
    purple: 285,
};

let _wallpaperAccentCache = {
    key: '',
    winner: 'blue',
};

export function hexToRgb(hex) {
    let cleanHex = hex.replace('#', '');
    if (cleanHex.length === 3)
        cleanHex = cleanHex.split('').map(c => c + c).join('');
    const num = parseInt(cleanHex, 16);
    return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255,
    };
}

export function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export function adjustBrightness(hex, factor) {
    const { r, g, b } = hexToRgb(hex);
    const clamp = val => Math.min(255, Math.max(0, Math.round(val)));
    const nr = clamp(factor >= 0 ? r + (255 - r) * factor : r * (1 + factor));
    const ng = clamp(factor >= 0 ? g + (255 - g) * factor : g * (1 + factor));
    const nb = clamp(factor >= 0 ? b + (255 - b) * factor : b * (1 + factor));
    const toHex = c => c.toString(16).padStart(2, '0');
    return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

export function mixColors(hex1, hex2, weightPercent, alpha = 1.0) {
    const w1 = Math.max(0, Math.min(100, weightPercent)) / 100;
    const w2 = 1.0 - w1;
    const rgb1 = hexToRgb(hex1);
    const rgb2 = hexToRgb(hex2);
    const r = Math.round(rgb1.r * w1 + rgb2.r * w2);
    const g = Math.round(rgb1.g * w1 + rgb2.g * w2);
    const b = Math.round(rgb1.b * w1 + rgb2.b * w2);
    if (alpha !== undefined && alpha < 1.0) {
        if (alpha <= 0)
            return 'transparent';
        return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    }
    const toHex = c => c.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
                break;
            case g:
                h = ((b - r) / d + 2) / 6;
                break;
            case b:
                h = ((r - g) / d + 4) / 6;
                break;
        }
        h *= 360;
    }
    return { h, s, l };
}

export function getWallpaperPath(isDark = false) {
    try {
        const bgSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });
        let uri = isDark
            ? (bgSettings.get_string('picture-uri-dark') || bgSettings.get_string('picture-uri'))
            : bgSettings.get_string('picture-uri');

        if (!uri)
            return null;

        let path = Gio.File.new_for_uri(uri).get_path();
        if ((!path || !GLib.file_test(path, GLib.FileTest.EXISTS)) && isDark) {
            uri = bgSettings.get_string('picture-uri');
            if (uri)
                path = Gio.File.new_for_uri(uri).get_path();
        }
        if (!path || !GLib.file_test(path, GLib.FileTest.EXISTS))
            return null;

        if (path.endsWith('.xml')) {
            const [bytes] = Gio.File.new_for_path(path).load_bytes(null);
            if (bytes) {
                const xmlStr = new TextDecoder().decode(bytes.toArray());
                const match = xmlStr.match(/<filename>(.*?)<\/filename>/) ||
                    xmlStr.match(/<file>(.*?)<\/file>/);
                if (match && match[1]) {
                    const subPath = match[1].trim();
                    if (GLib.file_test(subPath, GLib.FileTest.EXISTS))
                        path = subPath;
                }
            }
        }
        return path;
    } catch (_) {
        return null;
    }
}

export function extractAccentFromWallpaper(isDark = false) {
    const path = getWallpaperPath(isDark);
    if (!path)
        return 'blue';

    try {
        const info = Gio.File.new_for_path(path).query_info(
            'time::modified',
            Gio.FileQueryInfoFlags.NONE,
            null
        );
        const mtime = info.get_attribute_uint64('time::modified');
        const cacheKey = `${path}:${mtime}:${isDark}`;
        if (_wallpaperAccentCache.key === cacheKey)
            return _wallpaperAccentCache.winner;

        const pixbuf = GdkPixbuf.Pixbuf.new_from_file_at_scale(path, 32, 32, false);
        const pixels = pixbuf.get_pixels();
        const nChannels = pixbuf.get_n_channels();
        const rowstride = pixbuf.get_rowstride();
        const width = pixbuf.get_width();
        const height = pixbuf.get_height();

        const scores = {
            blue: 0,
            teal: 0,
            green: 0,
            yellow: 0,
            orange: 0,
            red: 0,
            pink: 0,
            purple: 0,
            slate: 0,
        };

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const offset = y * rowstride + x * nChannels;
                const hsl = rgbToHsl(pixels[offset], pixels[offset + 1], pixels[offset + 2]);

                if (hsl.l < 0.08 || hsl.l > 0.92)
                    continue;

                if (hsl.s < 0.16) {
                    scores.slate += (1.0 - hsl.s) * 0.45;
                    continue;
                }

                let closestKey = 'blue';
                let minDiff = 360;
                for (const [key, hue] of Object.entries(PRESET_HUES)) {
                    let diff = Math.abs(hsl.h - hue);
                    if (diff > 180)
                        diff = 360 - diff;
                    if (diff < minDiff) {
                        minDiff = diff;
                        closestKey = key;
                    }
                }

                scores[closestKey] += hsl.s * (1 - Math.abs(hsl.l - 0.5));
            }
        }

        let winner = 'blue';
        let maxScore = -1;
        for (const [key, score] of Object.entries(scores)) {
            if (score > maxScore) {
                maxScore = score;
                winner = key;
            }
        }

        _wallpaperAccentCache = { key: cacheKey, winner };
        return winner;
    } catch (e) {
        console.warn('[adwita-square] Failed to extract accent from wallpaper:', e);
        return 'blue';
    }
}
