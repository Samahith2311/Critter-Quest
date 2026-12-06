// The creature gallery is a development tool: only the dev server serves it, at /?gallery.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('gallery')) {
  void import('./gallery').then(({ startGallery }) => startGallery());
} else {
  void import('./landing');
}
