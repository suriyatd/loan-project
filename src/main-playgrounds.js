/**
 * Playgrounds Main Entry Point
 * 
 * Initialize router and register route handlers
 */

import { route, startRouter } from './router.js';
import { PlaygroundsListView } from './views/PlaygroundsList.js';
import { PlaygroundDetailView } from './views/PlaygroundDetail.js';

// Register routes
route('#/playgrounds', (el) => PlaygroundsListView(el));
route('#/playgrounds/:id', (el, id) => PlaygroundDetailView(el, id));
route('#/404', (el) => el.innerHTML = `<div class="container"><div class="card">Not found</div></div>`);

// Start the router
startRouter();