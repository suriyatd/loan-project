/**
 * OPTIONAL: Playgrounds Integration Hook for index.js
 * 
 * If you want to access Playgrounds within your existing app pages
 * or add Playgrounds-specific handlers to your existing index.js,
 * add this snippet to the DOMContentLoaded event.
 * 
 * This is OPTIONAL - Playgrounds works independently via the header button.
 */

// Add this to your DOMContentLoaded event in index.js (after existing code):

const playgroundsBtn = document.getElementById('playgroundsBtn');
if (playgroundsBtn) {
    playgroundsBtn.addEventListener('click', (e) => {
        // Navigation is handled by the hash router automatically
        // No action needed - the router will load the Playgrounds app
        console.log('Navigating to Playgrounds...');
    });
}

// OPTIONAL: Add a listener to handle Playgrounds route changes
// This allows you to do something when users navigate to/from Playgrounds
if (window.location.hash.startsWith('#/playgrounds')) {
    // User is in Playgrounds, hide loan-specific UI if needed
    const authButtons = document.querySelector('.auth-buttons');
    if (authButtons) {
        // Playgrounds has its own modal handling, no conflict
    }
}

// OPTIONAL: Expose a function to embed Playgrounds in your existing pages
window.openPlaygrounds = function() {
    window.location.hash = '#/playgrounds';
};

// OPTIONAL: Add keyboard shortcut for Playgrounds (Ctrl+Shift+P)
document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        window.openPlaygrounds();
    }
});