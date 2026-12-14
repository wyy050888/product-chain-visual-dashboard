(() => {
  function goToSystem() {
    if (location.hash.startsWith('#system-')) location.replace('index.html' + location.search + location.hash);
  }
  goToSystem();
  window.addEventListener('hashchange', goToSystem);
  document.addEventListener('click', event => {
    if (!event.target.closest('#lt-system-nav')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign('index.html' + location.search + '#system-business-rules');
  }, true);
})();
