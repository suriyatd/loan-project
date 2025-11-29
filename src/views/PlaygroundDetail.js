/**
 * Playground Detail View
 * 
 * Shows playground detail with tabs for Network, Wallets, and Tokens
 * Integrates with Reown wallet connection
 */

import { api } from '../api.js';
import { openModal } from '../components/Modal.js';
import { ethers } from 'https://esm.sh/ethers';

export async function PlaygroundDetailView(el, id) {
    el.innerHTML = `
    <div class="container" id="pg-root"></div>
  `;
    const root = el.querySelector('#pg-root');

    let state = {
        pg: null,
        networks: [],
        selectedNetwork: null,
        wallets: [],
        tokens: [],
        activeTab: 'network'
    };

    async function loadAll() {
        const [pg, nets, wallets, tokens] = await Promise.all([
            api.getPlayground(id),
            api.getNetworks(),
            api.getWallets(id),
            api.getTokens(id)
        ]);
        state.pg = pg;
        // filter networks by playground mode
        state.networks = nets.filter(n => state.pg.mode === 'testnet' ? n.environment === 'TESTNET' : n.environment === 'MAINNET');
        state.selectedNetwork = state.selectedNetwork || state.networks[0];
        state.wallets = wallets;
        state.tokens = tokens;
        render();
    }

    function render() {
        root.innerHTML = `
      <div class="header-row">
        <div>
          <h2>${state.pg.name}</h2>
          <div class="row" style="margin-top:4px;">
            <span class="badge">${state.pg.mode.toUpperCase()}</span>
          </div>
        </div>
        <div class="row">
          <label>Network</label>
          <select id="network-select" style="width: 300px;">
            ${state.networks.map(n => `<option value="${n.key}" ${n.key===state.selectedNetwork.key?'selected':''}>${n.name}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="card">
        <div class="grid cols-3">
          <div>
            <label>Network</label>
            <div>${state.selectedNetwork.name}</div>
          </div>
          <div>
            <label>Chain Type</label>
            <div>${state.selectedNetwork.chain_type}</div>
          </div>
          <div>
            <label>Environment</label>
            <div>${state.selectedNetwork.environment}</div>
          </div>
          <div>
            <label>Chain ID</label>
            <div>${state.selectedNetwork.chain_id}</div>
          </div>
          <div>
            <label>Symbol</label>
            <div>${state.selectedNetwork.symbol}</div>
          </div>
          <div>
            <label>RPC URL</label>
            <div style="overflow-wrap:anywhere; font-size: 12px;">${state.selectedNetwork.rpc_url}</div>
          </div>
        </div>
      </div>

      <div class="tabs">
        <button class="tab ${state.activeTab==='network'?'active':''}" data-tab="network">Network</button>
        <button class="tab ${state.activeTab==='wallets'?'active':''}" data-tab="wallets">Wallets</button>
        <button class="tab ${state.activeTab==='tokens'?'active':''}" data-tab="tokens">Tokens</button>
      </div>

      <div id="tab-content"></div>
    `;

    // Tab switching
    root.querySelectorAll('.tab').forEach(btn => {
      btn.onclick = () => {
        state.activeTab = btn.dataset.tab;
        renderTab();
      };
    });

    // Network change
    root.querySelector('#network-select').onchange = (e) => {
      const k = e.target.value;
      state.selectedNetwork = state.networks.find(n => n.key === k);
      render();
    };

    renderTab();
  }

  function renderTab() {
    const tabEl = root.querySelector('#tab-content');
    if (state.activeTab === 'network') {
      tabEl.innerHTML = `
        <div class="card">
          <h3>Network Details</h3>
          <div style="margin-top:6px; line-height:1.8;">
            <div><strong>Name:</strong> ${state.selectedNetwork.name}</div>
            <div><strong>Symbol:</strong> ${state.selectedNetwork.symbol} (${state.selectedNetwork.chain_type})</div>
            <div><strong>Chain ID:</strong> ${state.selectedNetwork.chain_id}</div>
            <div><strong>Environment:</strong> ${state.selectedNetwork.environment}</div>
            <div><strong>RPC URL:</strong> <span style="overflow-wrap:anywhere">${state.selectedNetwork.rpc_url}</span></div>
          </div>
        </div>
      `;
    }

    if (state.activeTab === 'wallets') {
      tabEl.innerHTML = `
        <div class="card">
          <div class="row" style="justify-content: space-between;">
            <h3>Wallets</h3>
            <div class="row">
              <button class="btn" id="btn-gen-custodial">Generate Custodial Wallet</button>
              <button class="btn secondary" id="btn-connect-external">Connect External Wallet</button>
            </div>
          </div>
          <div style="margin-top:10px">
            <h4>Connected Wallets (Network: ${state.selectedNetwork.name})</h4>
            ${state.wallets.length ? `
              <table class="table">
                <thead>
                  <tr><th>Type</th><th>Address</th><th>Network</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  ${state.wallets.map(w => `
                    <tr>
                      <td>${w.type}</td>
                      <td style="overflow-wrap:anywhere; font-size: 12px;">${w.address}</td>
                      <td>${w.network_key}</td>
                      <td><button class="btn secondary" data-del-wallet="${w.id}">Delete</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `: `<div class="card">No wallets yet.</div>`}
          </div>
        </div>
      `;

      tabEl.querySelector('#btn-gen-custodial').onclick = async () => {
        try {
          const w = await api.createCustodialWallet(state.pg.id, state.selectedNetwork.key);
          state.wallets.unshift(w);
          renderTab();
        } catch (e) {
          alert('Error creating wallet: ' + e.message);
        }
      };

      tabEl.querySelector('#btn-connect-external').onclick = async () => {
        // Uses your existing Reown modal via window.ethereum
        const result = await connectExternalWalletViaReown(state.selectedNetwork);
        if (result?.address) {
          const saved = await api.connectExternalWallet(state.pg.id, result.address, state.selectedNetwork.key, 'External Wallet');
          state.wallets.unshift(saved);
          renderTab();
        }
      };

      tabEl.addEventListener('click', async (e) => {
        const id = e.target.dataset.delWallet;
        if (id) {
          if (confirm('Delete wallet?')) {
            await api.deleteWallet(id);
            state.wallets = state.wallets.filter(w => String(w.id) !== String(id));
            renderTab();
          }
        }
      });
    }

    if (state.activeTab === 'tokens') {
      tabEl.innerHTML = `
        <div class="card">
          <div class="row" style="justify-content: space-between; align-items:center">
            <h3>Tokens</h3>
            <button class="btn" id="btn-create-token">Create Token</button>
          </div>
          ${!state.tokens.length ? `<div class="card">No tokens created yet.</div>` : `
          <table class="table">
            <thead>
              <tr><th>Name</th><th>Symbol</th><th>Status</th><th>Supply</th><th>Network</th><th>Owner</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${state.tokens.map(t => `
                <tr>
                  <td>${t.name}</td>
                  <td>${t.symbol}</td>
                  <td>
                    <span class="badge ${t.status==='DRAFT'?'draft':(t.status==='DEPLOYED'?'ok':'warn')}">${t.status}</span>
                  </td>
                  <td>${t.initial_supply}</td>
                  <td>${t.network_key}</td>
                  <td style="max-width:260px; overflow-wrap:anywhere; font-size: 12px;">${getWalletAddress(t.owner_wallet_id)}</td>
                  <td class="row">
                    <button class="btn secondary" data-details="${t.id}" title="View Details">i</button>
                    ${t.status==='DRAFT'
                      ? `<button class="btn" data-deploy="${t.id}">Deploy</button>`
                      : `<a class="btn secondary" href="${getExplorerLink(t)}" target="_blank">Explorer</a>`
                    }
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>`}
        </div>
      `;

      // Helper to map owner wallet id to address quickly
      function getWalletAddress(walletId) {
        const w = state.wallets.find(w => String(w.id) === String(walletId));
        return w?.address || '';
      }
      function getExplorerLink(t) {
        if (!t.contract_address) return '#';
        // simple guess for explorers
        if (t.chain_id === 11155111) return `https://sepolia.etherscan.io/address/${t.contract_address}`;
        if (t.chain_id === 97) return `https://testnet.bscscan.com/address/${t.contract_address}`;
        return '#';
      }

      tabEl.querySelector('#btn-create-token').onclick = () => openCreateTokenModal();

      tabEl.addEventListener('click', async (e) => {
        const detailsId = e.target.dataset.details;
        const deployId = e.target.dataset.deploy;
        if (detailsId) {
          const token = await api.getToken(detailsId);
          openTokenDetailsModal(token);
        }
        if (deployId) {
          const token = state.tokens.find(t => String(t.id) === String(deployId));
          openDeployConfirmModal(token);
        }
      });

      function openCreateTokenModal() {
        const walletsForNetwork = state.wallets.filter(w => w.network_key === state.selectedNetwork.key);
        const { el: m1, close: close1 } = openModal(`
          <h3>Create New Token</h3>
          <div class="grid cols-2">
            <div><label>Token Name</label><input id="tok-name" placeholder="R coin"/></div>
            <div><label>Symbol</label><input id="tok-symbol" placeholder="RS" maxlength="16"/></div>
            <div><label>Decimals</label><input id="tok-decimals" type="number" value="18" min="0" max="36"/></div>
            <div><label>Initial Supply</label><input id="tok-supply" placeholder="1000000"/></div>
            <div class="grid cols-1" style="grid-column: 1 / -1;">
              <label>Description</label><textarea id="tok-desc" rows="3" placeholder="Optional"></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn secondary" id="cancel">Cancel</button>
            <button class="btn" id="next">Next</button>
          </div>
        `);

        m1.querySelector('#cancel').onclick = close1;
        m1.querySelector('#next').onclick = () => {
          const name = m1.querySelector('#tok-name').value.trim();
          const symbol = m1.querySelector('#tok-symbol').value.trim();
          const decimals = Number(m1.querySelector('#tok-decimals').value);
          const initial_supply = m1.querySelector('#tok-supply').value.trim().replace(/,/g,'');
          const description = m1.querySelector('#tok-desc').value.trim();
          if (!name || !symbol || !initial_supply) { alert('Fill required fields'); return; }
          close1();

          const { el: m2, close: close2 } = openModal(`
            <h3>Confirm Token</h3>
            <div class="card">
              <div><strong>Playground:</strong> ${state.pg.name}</div>
              <div><strong>Network:</strong> ${state.selectedNetwork.name}</div>
              <div style="margin-top:8px">
                <label>Owner/Deployer Wallet</label>
                <select id="owner-wallet">
                  ${walletsForNetwork.length ? walletsForNetwork.map(w => `<option value="${w.id}">${w.type} - ${w.address}</option>`).join('') : '<option value="">No wallets connected for this network</option>'}
                </select>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn secondary" id="back">Cancel</button>
              <button class="btn" id="create">Create</button>
            </div>
          `);

          m2.querySelector('#back').onclick = close2;
          m2.querySelector('#create').onclick = async () => {
            const ownerWalletId = m2.querySelector('#owner-wallet').value;
            if (!ownerWalletId) { alert('Please select a wallet'); return; }
            const token = await api.createToken(state.pg.id, {
              name, symbol, decimals, initialSupply: initial_supply,
              description, networkKey: state.selectedNetwork.key, ownerWalletId: Number(ownerWalletId)
            });
            state.tokens.unshift(token);
            close2();
            renderTab();
          };
        };
      }

      function openTokenDetailsModal(token) {
        const wallet = state.wallets.find(w => String(w.id) === String(token.owner_wallet_id));
        const created = new Date(token.created_at).toLocaleString();
        const updated = new Date(token.updated_at).toLocaleString();
        const { close } = openModal(`
          <h3>${token.name} Details</h3>
          <div class="card">
            <div style="display:flex; justify-content:space-between;">
              <div><strong>Token Name:</strong> ${token.name}</div>
              <div><span class="badge ${token.status==='DRAFT'?'draft':'ok'}">${token.status}</span></div>
            </div>
            <div style="margin-top:10px">
              <h4>Token Information:</h4>
              <div>Symbol: ${token.symbol}</div>
              <div>Decimals: ${token.decimals}</div>
              <div>Initial Supply: ${token.initial_supply}</div>
              <div>Standard: ERC20</div>
            </div>
            <div style="margin-top:10px">
              <h4>Deployment Information:</h4>
              <div>Network: ${token.network_key === 'ethereum-sepolia' ? 'Ethereum Sepolia' : token.network_key}</div>
              <div>Chain ID: ${token.chain_id}</div>
              <div>Owner/Deployer Wallet: <span style="overflow-wrap:anywhere; font-size: 12px;">${wallet?.address || ''}</span></div>
              ${token.contract_address ? `<div>Contract: <span style="overflow-wrap:anywhere; font-size: 12px;">${token.contract_address}</span></div>` : ''}
              ${token.deployed_tx_hash ? `<div>Tx: <span style="overflow-wrap:anywhere; font-size: 12px;">${token.deployed_tx_hash}</span></div>` : ''}
            </div>
            <div style="margin-top:10px">
              <h4>Timeline</h4>
              <div>Created: ${created}</div>
              <div>Last Updated: ${updated}</div>
            </div>
          </div>
          <div class="modal-footer">
            <span></span>
            <button class="btn secondary" id="close">Close</button>
          </div>
        `);
        document.querySelector('#modal-root .modal #close').onclick = close;
      }

      function openDeployConfirmModal(token) {
        const wallet = state.wallets.find(w => String(w.id) === String(token.owner_wallet_id));
        const { el: m, close } = openModal(`
          <h3>Deploy Token to Blockchain?</h3>
          <div class="card">
            <div>Token Name: ${token.name}</div>
            <div>Symbol: ${token.symbol}</div>
            <div>Initial Supply: ${token.initial_supply}</div>
            <div>Network: ${state.selectedNetwork.name}</div>
            <div class="row" style="margin-top:8px; color:#fbbf24">⚠️ Warning: This action cannot be undone. Once deployed, the token will be on the blockchain permanently.</div>
          </div>
          <div class="modal-footer">
            <button class="btn secondary" id="cancel">Cancel</button>
            <button class="btn warn" id="yes">Yes, Deploy Token</button>
          </div>
        `);

        m.querySelector('#cancel').onclick = close;
        m.querySelector('#yes').onclick = async () => {
          try {
            if (wallet.type === 'CUSTODIAL') {
              await api.deployTokenCustodial(token.id);
              await loadAll();
              close();
            } else {
              // External wallet deploy in browser
              const res = await deployWithExternalWallet(token, state.selectedNetwork);
              if (res?.contractAddress && res?.txHash) {
                await api.markDeployed(token.id, res);
                await loadAll();
              }
              close();
            }
          } catch (e) {
            alert('Deploy failed: ' + e.message);
          }
        };
      }
    }
  }

  // Connect external wallet via Reown/window.ethereum
  async function connectExternalWalletViaReown(network) {
    let provider = window.ethereum;
    if (!provider) {
      alert('No wallet provider found. Ensure MetaMask or Reown is installed.');
      return null;
    }

    // Switch chain if needed
    const chainIdHex = '0x' + Number(network.chain_id).toString(16);
    try {
      const curChain = await provider.request({ method: 'eth_chainId' });
      if (curChain !== chainIdHex) {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: chainIdHex }]
        });
      }
    } catch (e) {
      // try add then switch
      try {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: chainIdHex,
            chainName: network.name,
            nativeCurrency: { name: network.symbol, symbol: network.symbol, decimals: 18 },
            rpcUrls: [network.rpc_url],
          }]
        });
      } catch (e2) {
        console.warn('add/switch chain failed', e2);
      }
    }

    const accounts = await provider.request({ method: 'eth_requestAccounts' });
    return { address: accounts[0], provider };
  }

  // Deploy token with external wallet
  async function deployWithExternalWallet(token, network) {
    const injected = window.ethereum;
    if (!injected) {
      alert('No wallet provider found.');
      return null;
    }
    const provider = new ethers.BrowserProvider(injected);
    const signer = await provider.getSigner();

    // Load artifact ABI + bytecode from server
    const artifactRes = await fetch((import.meta.env.VITE_API_BASE || 'http://localhost:8990') + '/artifact/PlaygroundToken.json')
      .catch(() => null);

    if (!artifactRes || !artifactRes.ok) {
      alert('Artifact not available on server.');
      return null;
    }
    const artifact = await artifactRes.json();
    const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signer);

    // amount with decimals
    const decimals = BigInt(token.decimals);
    const base = BigInt(10) ** decimals;
    const supplyUnits = BigInt(token.initial_supply.replace(/,/g, '')) * base;

    const tx = await factory.deploy(token.name, token.symbol, Number(token.decimals), supplyUnits, (await signer.getAddress()));
    const receipt = await tx.wait();
    return { contractAddress: receipt.contractAddress, txHash: receipt.hash };
  }

  await loadAll();
}