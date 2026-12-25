const paths = {
  single:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="3"/>',
  compare:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  explore:
    '<path d="m12 2 2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1z"/>',
  settings:
    '<path d="M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  reset: '<path d="M3 10a9 9 0 1 1 1.8 8M3 4v6h6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16"/>',
  full: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  immersive:
    '<path d="M4 9V4h5m11 5V4h-5M4 15v5h5m11-5v5h-5"/><circle cx="12" cy="12" r="2"/>',
  book: '<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1zM12 6v14"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  play: '<path d="m7 4 12 8-12 8z" fill="currentColor" stroke="none"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6v6l4 2"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zm-9 10 9 4 9-4m-18 5 9 4 9-4"/>',
  aperture:
    '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="3.8" ry="9" transform="rotate(38 12 12)"/>',
  cross: '<path d="m6 6 12 12m0-12L6 18"/>',
  back: '<path d="M5 5v14m13-14L7 12l11 7z"/>',
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  chevs: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5"/>',
  import: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M6 13h2m2 0h8"/>',
  monitor:
    '<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
};
export function icon(k, size = 16) {
  return (
    '<svg class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[k] +
    "</svg>"
  );
}
export const mark =
  '<svg width="45" height="45" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true"><circle cx="24" cy="24" r="18.3" opacity=".55"/><ellipse cx="24" cy="24" rx="9" ry="19" transform="rotate(-38 24 24)"/><ellipse cx="24" cy="24" rx="9" ry="19" transform="rotate(38 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7"/><circle cx="24" cy="24" r="2.2" fill="currentColor"/></svg>';
