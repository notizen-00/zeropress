export const localThemes = [
  { id: 'atlas', version: '1.1.0', name: 'Atlas', description: 'An editorial theme with an editable homepage built from ZeroPress blocks.' },
  { id: 'folio', version: '1.0.0', name: 'Folio', description: 'An editorial theme for essays and long reads.' },
  { id: 'study-center', version: '1.0.0', name: 'Study Center', description: 'An education theme with a course directory and responsive navigation.' },
  { id: 'fkg-unej', version: '1.1.0', name: 'FKG UNEJ', description: 'Tema fakultas dengan foto kampus, menu akademik, dan beranda yang dapat disunting di Visual Builder.' },
  { id: 'material-you', version: '1.0.0', name: 'Material You Theme', description: 'Tema kreatif bernuansa lavender dengan hero editor, kartu pastel, dan seluruh konten yang dapat diedit lewat Visual Builder.' },
];

export function localTheme(manifest?: { id: string; version: string }) {
  return localThemes.find(theme => theme.id === manifest?.id && (
    theme.version === manifest.version || (theme.id === 'fkg-unej' && manifest.version === '1.0.0')
  ));
}
