import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

type PluginEntry = string | [string, Record<string, unknown>?];

type AppConfig = {
  expo: {
    userInterfaceStyle: string;
    plugins: PluginEntry[];
    android?: { adaptiveIcon?: { backgroundColor?: string } };
  };
};

function pluginName(entry: PluginEntry): string {
  return typeof entry === 'string' ? entry : entry[0];
}

function source(relativePath: string): string {
  return readFileSync(join(process.cwd(), relativePath), 'utf8');
}

function plugin(name: string): Record<string, unknown> | undefined {
  const config = JSON.parse(source('app.json')) as AppConfig;
  const found = config.expo.plugins.find((entry) => pluginName(entry) === name);
  return found && typeof found !== 'string' ? found[1] : undefined;
}

describe('dark-only native configuration', () => {
  it('forces a dark interface with dark splash and root colors', () => {
    const config = JSON.parse(source('app.json')) as AppConfig;
    const splash = plugin('expo-splash-screen');

    expect(config.expo.userInterfaceStyle).toBe('dark');
    expect(config.expo.plugins.some((entry) => pluginName(entry) === 'expo-system-ui')).toBe(true);
    expect(config.expo.android?.adaptiveIcon?.backgroundColor).toBe('#0B1120');
    expect(splash?.backgroundColor).toBe('#0B1120');
    expect(splash?.dark).toBeUndefined();
    expect(JSON.stringify(config.expo)).not.toContain('#F8FAFC');
  });

  it('keeps status bar content light before and after React mounts', () => {
    const layout = source('src/app/_layout.tsx');

    expect(layout).toContain('<StatusBar style="light" />');
    expect(layout).not.toContain("scheme === 'dark'");
    expect(plugin('expo-status-bar')?.style).toBe('light');
  });
});
