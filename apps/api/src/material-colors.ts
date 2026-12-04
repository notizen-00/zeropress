import { Hct, SchemeTonalSpot, argbFromHex, hexFromArgb } from '@material/material-color-utilities';
import {
  materialRoles,
  materialSchemesSchema,
  type ThemeConfig,
} from '../../../packages/shared/src/theme';

export function compileMaterialColors(config: ThemeConfig): ThemeConfig {
  const material = config.settings.material;
  if (!material) return config;
  const seed = material.seed.toLowerCase();
  const palette = (dark: boolean) => {
    const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0);
    return Object.fromEntries(materialRoles.map((role) => [role, hexFromArgb(scheme[role])]));
  };
  const colorSchemes = materialSchemesSchema.parse({
    seed,
    light: palette(false),
    dark: palette(true),
  });
  const roles = colorSchemes[material.mode === 'dark' ? 'dark' : 'light'];
  return {
    ...config,
    settings: {
      ...config.settings,
      colors: {
        primary: roles.primary,
        secondary: roles.secondary,
        background: roles.surface,
        foreground: roles.onSurface,
        muted: roles.surfaceContainer,
        border: roles.outlineVariant,
      },
    },
    colorSchemes,
  };
}
