// Runs before the app starts, so the first paint already has the right colours
// (no white flash on a dark phone). The app keeps the choice in localStorage
// next to its own settings; "auto" or nothing stored follows the system.
(function () {
  var theme = null;
  try {
    theme = localStorage.getItem('cogito-theme');
  } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#14181A' : '#F4F5F2');
})();
