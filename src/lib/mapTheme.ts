// Map tiles that follow the page's light/dark theme (set by the header toggle).
import type { Map as MlMap, StyleSpecification } from 'maplibre-gl';

export const isDark = () => document.documentElement.dataset.theme === 'dark';
export const styleUrl = () => `https://tiles.openfreemap.org/styles/${isDark() ? 'dark' : 'positron'}`;
/** A plain background, used when the tile server can't be reached. */
export const plainStyle = (): StyleSpecification => ({
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': isDark() ? '#1c2128' : '#e8eef3' } }],
});

/** Swap a map's tiles when the theme changes, keeping our own sources (and the layers drawn from them). */
export function followTheme(map: MlMap, own: string[] = []) {
  document.addEventListener('theme:change', () => {
    map.setStyle(styleUrl(), {
      transformStyle: (prev, next) => {
        if (!prev) return next;
        const sources = { ...next.sources };
        for (const id of own) if (prev.sources[id]) sources[id] = prev.sources[id];
        const layers = [...next.layers, ...prev.layers.filter((l) => 'source' in l && own.includes(l.source as string))];
        return { ...next, sources, layers };
      },
    });
  });
}
