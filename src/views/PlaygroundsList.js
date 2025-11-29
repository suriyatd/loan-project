/**
 * Playgrounds List View
 * 
 * Shows list of playgrounds with create and delete options
 */

import { api } from '../api.js';
import { openModal } from '../components/Modal.js';
import { navigate } from '../router.js';

export async function PlaygroundsListView(el) {
    el.innerHTML = `
    <div class="container">
      <div class="header-row">
        <h2>Playgrounds</h2>
        <button class="btn" id="btn-new">Create Playground</button>
      </div>
      <div id="pg-list"></div>
    </div>
  `;

    const pgList = el.querySelector('#pg-list');

    function renderRows(items) {
        if (!items.length) {
            pgList.innerHTML = `<div class="card">No playgrounds yet. Create one to get started.</div>`;
            return;
        }
        pgList.innerHTML = items.map(p => `
      <div class="card">
        <div class="row" style="justify-content: space-between;">
          <div>
            <div style="font-weight:600">${p.name}</div>
            <div class="row" style="gap:8px; margin-top:6px;">
              <span class="badge">${p.mode.toUpperCase()}</span>
              <span class="muted" style="color:#a9b1c7">${p.description || ''}</span>
            </div>
          </div>
          <div class="row">
            <button class="btn secondary" data-open="${p.id}">Open</button>
            <button class="btn danger" data-del="${p.id}">Delete</button>
          </div>
        </div>
      </div>
    `).join('');
    }

    async function load() {
        const data = await api.getPlaygrounds();
        renderRows(data);
    }

    el.querySelector('#btn-new').addEventListener('click', () => {
        const { el: modalEl, close } = openModal(`
      <h3>Create Playground</h3>
      <div class="grid cols-1">
        <div>
          <label>Name</label>
          <input id="pg-name" placeholder="e.g., Demo" />
        </div>
        <div>
          <label>Mode</label>
          <select id="pg-mode">
            <option value="testnet">Testnet</option>
            <option value="mainnet">Mainnet</option>
          </select>
        </div>
        <div>
          <label>Description</label>
          <textarea id="pg-desc" rows="3" placeholder="Optional"></textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn secondary" id="cancel">Cancel</button>
        <button class="btn" id="create">Create</button>
      </div>
    `);

        modalEl.querySelector('#cancel').onclick = close;
        modalEl.querySelector('#create').onclick = async() => {
            const name = modalEl.querySelector('#pg-name').value.trim();
            const mode = modalEl.querySelector('#pg-mode').value;
            const description = modalEl.querySelector('#pg-desc').value.trim();
            if (!name) { alert('Name required'); return; }
            await api.createPlayground({ name, mode, description });
            close();
            await load();
        };
    });

    pgList.addEventListener('click', async(e) => {
        const openId = e.target.dataset.open;
        const delId = e.target.dataset.del;
        if (openId) navigate(`#/playgrounds/${openId}`);
        if (delId) {
            if (confirm('Delete this playground?')) {
                await api.deletePlayground(delId);
                await load();
            }
        }
    });

    await load();
}