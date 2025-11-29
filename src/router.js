/**
 * Simple Hash Router
 * 
 * Manages client-side routing using hash-based URLs
 * Compatible with vanilla JS; no framework required
 */

const routes = {};

/**
 * Register a route handler
 * Usage:
 *   route('#/playgrounds', (el) => PlaygroundsListView(el));
 *   route('#/playgrounds/:id', (el, id) => PlaygroundDetailView(el, id));
 */
export function route(path, cb) {
    routes[path] = cb;
}

/**
 * Navigate to a path
 */
export function navigate(path) {
    window.location.hash = path;
}

/**
 * Start the router - call once on page load
 */
export function startRouter() {
    window.addEventListener('hashchange', render);
    if (!window.location.hash) window.location.hash = '#/playgrounds';
    render();
}

function parseHash() {
    const hash = window.location.hash || '#/';
    const [path, query] = hash.slice(1).split('?');
    return { path: '#' + path, query };
}

async function render() {
    const app = document.getElementById('app');
    const { path } = parseHash();

    // dynamic match for /playgrounds/:id
    if (path.startsWith('#/playgrounds/')) {
        return routes['#/playgrounds/:id'] ? .(app, path.split('/')[2]);
    }
    const cb = routes[path] || routes['#/404'];
    cb && cb(app);
}