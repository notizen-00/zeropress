export const localThemes = [
  { id: 'atlas', version: '1.0.0', name: 'Atlas', description: 'A visual builder theme with a photographic breadcrumb and editable navigation.' },
  { id: 'folio', version: '1.0.0', name: 'Folio', description: 'An editorial theme for essays and long reads.' },
  { id: 'study-center', version: '1.0.0', name: 'Study Center', description: 'An education theme with a course directory and responsive navigation.' },
];

export function localTheme(manifest?: { id: string; version: string }) {
  return localThemes.find(theme => theme.id === manifest?.id && theme.version === manifest.version);
}
