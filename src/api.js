/**
 * Playgrounds API Client
 * 
 * Communicates with the /api/playgrounds endpoints
 */

const API_BASE =
    import.meta.env.VITE_API_BASE || 'http://localhost:8990';

async function http(method, url, data) {
    const res = await fetch(API_BASE + url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || res.statusText);
    }
    return res.json();
}

export const api = {
    getNetworks: () => http('GET', '/api/networks'),
    getPlaygrounds: () => http('GET', '/api/playgrounds'),
    createPlayground: (payload) => http('POST', '/api/playgrounds', payload),
    deletePlayground: (id) => http('DELETE', `/api/playgrounds/${id}`),
    getPlayground: (id) => http('GET', `/api/playgrounds/${id}`),

    getWallets: (playgroundId) => http('GET', `/api/playgrounds/${playgroundId}/wallets`),
    createCustodialWallet: (playgroundId, networkKey) =>
        http('POST', `/api/playgrounds/${playgroundId}/wallets`, { networkKey }),
    connectExternalWallet: (playgroundId, address, networkKey, label) =>
        http('POST', `/api/playgrounds/${playgroundId}/wallets/external`, { address, networkKey, label }),
    deleteWallet: (id) => http('DELETE', `/api/wallets/${id}`),

    getTokens: (playgroundId) => http('GET', `/api/playgrounds/${playgroundId}/tokens`),
    createToken: (playgroundId, token) => http('POST', `/api/playgrounds/${playgroundId}/tokens`, token),
    getToken: (id) => http('GET', `/api/tokens/${id}`),
    deployTokenCustodial: (id) => http('POST', `/api/tokens/${id}/deploy`),
    markDeployed: (id, payload) => http('POST', `/api/tokens/${id}/markDeployed`, payload),
};