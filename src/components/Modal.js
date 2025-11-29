/**
 * Modal Component
 * 
 * Lightweight modal/dialog system
 */

export function openModal(contentHtml, { onClose } = {}) {
    const root = document.getElementById('modal-root');
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `<div class="modal">${contentHtml}</div>`;
    root.appendChild(backdrop);

    function close() {
        root.removeChild(backdrop);
        onClose && onClose();
    }

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) close();
    });

    return { close, el: backdrop.querySelector('.modal'), backdrop };
}