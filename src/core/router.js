const VALID_PATHS = new Set(['/', '/snake', '/tetris', '/minesweeper']);

/**
 * @param {string} path
 * @returns {string}
 */
function normalizePath(path) {
  if (!path) return '/';
  const onlyPath = path.split('?')[0].split('#')[0];
  return VALID_PATHS.has(onlyPath) ? onlyPath : '/';
}

/**
 * @param {{ onRoute: (path: string) => void }} options
 */
export function createRouter(options) {
  const { onRoute } = options;

  /**
   * @param {string} path
   * @param {boolean} replace
   */
  function go(path, replace = false) {
    const target = normalizePath(path);
    const current = normalizePath(window.location.pathname);

    if (replace) {
      window.history.replaceState({}, '', target);
    } else if (target !== current) {
      window.history.pushState({}, '', target);
    }

    onRoute(target);
  }

  function handlePopState() {
    onRoute(normalizePath(window.location.pathname));
  }

  /**
   * @param {MouseEvent} event
   */
  function handleLinkClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const anchor = target.closest('a[data-nav]');
    if (!(anchor instanceof HTMLAnchorElement)) return;

    const href = anchor.getAttribute('href');
    if (!href) return;

    event.preventDefault();
    go(href);
  }

  window.addEventListener('popstate', handlePopState);
  document.addEventListener('click', handleLinkClick);

  return {
    start() {
      onRoute(normalizePath(window.location.pathname));
    },
    go,
    destroy() {
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('click', handleLinkClick);
    },
  };
}
