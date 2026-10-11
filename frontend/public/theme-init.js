/* Blocking head bootstrap: set native chrome before CSS or React can paint. */
(function () {
  var saved = null;
  try { saved = localStorage.getItem('trustlaunch-theme'); } catch (_) { /* Storage may be unavailable. */ }
  var dark = false;
  try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (_) { /* Light is the safe fallback. */ }
  document.documentElement.dataset.theme = saved === 'light' || saved === 'dark' ? saved : dark ? 'dark' : 'light';
})();
