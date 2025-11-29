/**
 * Playgrounds Routes Module
 * 
 * This module registers all playground-related API routes.
 * It integrates with an existing MySQL pool and is designed to be
 * registered as a plugin or called from your main Fastify server.
 * 
 * Usage in server.js:
 *   import { registerPlaygroundRoutes } from './server/playgrounds-routes.js';
 *   await registerPlaygroundRoutes(fastify, pool);
 */

import { readFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { ethers } from 'ethers';
import { encrypt, decrypt } from './util/crypto.js';

const __dirname = path.dirname(fileURLToPath(
    import.meta.url));

/**
 * Utility: get network by key
 */
async function getNetworkByKey(pool, networkKey) {
    const [rows] = await pool.query('SELECT * FROM networks WHERE `key`=? AND enabled=1', [networkKey]);
    return rows[0];
}

/**
 * Register all playground routes
 */
export async function registerPlaygroundRoutes(fastify, pool) {
    /**
     * GET /api/networks
     * List all enabled networks
     */
    fastify.get('/api/networks', async(req, reply) => {
        const [rows] = await pool.query('SELECT * FROM networks WHERE enabled=1 ORDER BY environment DESC, name ASC');
        return rows;
    });

    /**
     * GET /api/playgrounds
     * List all playgrounds
     */
    fastify.get('/api/playgrounds', async(req, reply) => {
        const [rows] = await pool.query('SELECT * FROM playgrounds ORDER BY created_at DESC');
        return rows;
    });

    /**
     * POST /api/playgrounds
     * Create a new playground
     */
    fastify.post('/api/playgrounds', async(req, reply) => {
        const { name, mode, description, userId = null } = req.body || {};
        if (!name || !mode) return reply.code(400).send({ error: 'name and mode are required' });
        const [res] = await pool.query(
            'INSERT INTO playgrounds (user_id, name, mode, description) VALUES (?,?,?,?)', [userId, name, mode, description || null]
        );
        const [rows] = await pool.query('SELECT * FROM playgrounds WHERE id=?', [res.insertId]);
        return rows[0];
    });

    /**
     * DELETE /api/playgrounds/:id
     * Delete a playground
     */
    fastify.delete('/api/playgrounds/:id', async(req, reply) => {
        const { id } = req.params;
        await pool.query('DELETE FROM playgrounds WHERE id=?', [id]);
        return { ok: true };
    });

    /**
     * GET /api/playgrounds/:id
     * Get a specific playground
     */
    fastify.get('/api/playgrounds/:id', async(req, reply) => {
        const { id } = req.params;
        const [rows] = await pool.query('SELECT * FROM playgrounds WHERE id=?', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'Not found' });
        return rows[0];
    });

    /**
     * GET /api/playgrounds/:id/wallets
     * List wallets for a playground
     */
    fastify.get('/api/playgrounds/:id/wallets', async(req, reply) => {
        const { id } = req.params;
        const [rows] = await pool.query('SELECT * FROM wallets WHERE playground_id=? ORDER BY created_at DESC', [id]);
        return rows;
    });

    /**
     * POST /api/playgrounds/:id/wallets
     * Generate a custodial wallet
     */
    fastify.post('/api/playgrounds/:id/wallets', async(req, reply) => {
        const { id } = req.params;
        const { networkKey } = req.body || {};
        if (!networkKey) return reply.code(400).send({ error: 'networkKey required' });

        const network = await getNetworkByKey(pool, networkKey);
        if (!network) return reply.code(400).send({ error: 'Invalid networkKey' });

        const wallet = ethers.Wallet.createRandom();
        const enc = encrypt(wallet.privateKey);

        const [res] = await pool.query(
            'INSERT INTO wallets (playground_id, `type`, address, label, network_key, chain_id, encrypted_private_key) VALUES (?,?,?,?,?,?,?)', [id, 'CUSTODIAL', wallet.address, 'Custodial Wallet', network.key, network.chain_id, enc]
        );
        const [rows] = await pool.query('SELECT * FROM wallets WHERE id=?', [res.insertId]);
        return rows[0];
    });

    /**
     * POST /api/playgrounds/:id/wallets/external
     * Connect an external wallet
     */
    fastify.post('/api/playgrounds/:id/wallets/external', async(req, reply) => {
        const { id } = req.params;
        const { address, networkKey, label = 'External Wallet' } = req.body || {};
        if (!address || !networkKey) return reply.code(400).send({ error: 'address and networkKey required' });

        const network = await getNetworkByKey(pool, networkKey);
        if (!network) return reply.code(400).send({ error: 'Invalid networkKey' });

        const [res] = await pool.query(
            'INSERT INTO wallets (playground_id, `type`, address, label, network_key, chain_id) VALUES (?,?,?,?,?,?)', [id, 'EXTERNAL', address, label, network.key, network.chain_id]
        );
        const [rows] = await pool.query('SELECT * FROM wallets WHERE id=?', [res.insertId]);
        return rows[0];
    });

    /**
     * DELETE /api/wallets/:id
     * Delete a wallet
     */
    fastify.delete('/api/wallets/:id', async(req, reply) => {
        const { id } = req.params;
        await pool.query('DELETE FROM wallets WHERE id=?', [id]);
        return { ok: true };
    });

    /**
     * GET /api/playgrounds/:id/tokens
     * List tokens for a playground
     */
    fastify.get('/api/playgrounds/:id/tokens', async(req, reply) => {
        const { id } = req.params;
        const [rows] = await pool.query('SELECT * FROM tokens WHERE playground_id=? ORDER BY created_at DESC', [id]);
        return rows;
    });

    /**
     * POST /api/playgrounds/:id/tokens
     * Create a new token (draft)
     */
    fastify.post('/api/playgrounds/:id/tokens', async(req, reply) => {
        const { id } = req.params;
        const { name, symbol, decimals, initialSupply, description, networkKey, ownerWalletId } = req.body || {};

        if (!name || !symbol || decimals == null || !initialSupply || !networkKey || !ownerWalletId) {
            return reply.code(400).send({ error: 'Required fields missing' });
        }

        const network = await getNetworkByKey(pool, networkKey);
        if (!network) return reply.code(400).send({ error: 'Invalid networkKey' });

        const [res] = await pool.query(
            `INSERT INTO tokens (playground_id, name, symbol, decimals, initial_supply, description, status, network_key, chain_id, owner_wallet_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`, [id, name, symbol.toUpperCase(), Number(decimals), String(initialSupply), description || null, 'DRAFT', network.key, network.chain_id, ownerWalletId]
        );
        const [rows] = await pool.query('SELECT * FROM tokens WHERE id=?', [res.insertId]);
        return rows[0];
    });

    /**
     * GET /api/tokens/:id
     * Get token details with owner wallet info
     */
    fastify.get('/api/tokens/:id', async(req, reply) => {
        const { id } = req.params;
        const [rows] = await pool.query('SELECT * FROM tokens WHERE id=?', [id]);
        if (!rows[0]) return reply.code(404).send({ error: 'Not found' });
        const token = rows[0];
        // Attach owner wallet
        const [w] = await pool.query('SELECT * FROM wallets WHERE id=?', [token.owner_wallet_id]);
        token.ownerWallet = w[0] || null;
        return token;
    });

    /**
     * POST /api/tokens/:id/deploy
     * Deploy token using custodial wallet (server-side signing)
     */
    fastify.post('/api/tokens/:id/deploy', async(req, reply) => {
        const { id } = req.params;

        // Load token + owner wallet
        const [
            [token]
        ] = await pool.query('SELECT * FROM tokens WHERE id=?', [id]);
        if (!token) return reply.code(404).send({ error: 'Token not found' });

        const [
            [ownerWallet]
        ] = await pool.query('SELECT * FROM wallets WHERE id=?', [token.owner_wallet_id]);
        if (!ownerWallet) return reply.code(400).send({ error: 'Owner wallet not found' });

        if (ownerWallet.type !== 'CUSTODIAL') {
            return reply.code(400).send({ error: 'Use external deployment flow for EXTERNAL wallets' });
        }

        // Set deploying
        await pool.query('UPDATE tokens SET status=? WHERE id=?', ['DEPLOYING', id]);

        // Load network
        const network = await getNetworkByKey(pool, token.network_key);
        if (!network) return reply.code(400).send({ error: 'Invalid network' });

        // Prepare ethers signer + multi-RPC + retry/backoff
        const pk = decrypt(ownerWallet.encrypted_private_key);
        const rpcRaw = process.env.RPC_URLS || network.rpc_url || '';
        const rpcUrls = rpcRaw.split(',').map((s) => s.trim()).filter(Boolean);
        if (rpcUrls.length === 0) rpcUrls.push('http://127.0.0.1:8545');

        // Load artifact
        let artifactPath = path.join(__dirname, 'artifacts', 'PlaygroundToken.json');
        let artifact;
        try {
            artifact = JSON.parse(await readFile(artifactPath, 'utf-8'));
        } catch (e) {
            await pool.query('UPDATE tokens SET status=? WHERE id=?', ['FAILED', id]);
            return reply.code(500).send({ error: 'Artifact not found. Compile contracts first.' });
        }

        // simple sleep helper
        const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

        // Attempt deploy across all configured RPC endpoints with retries/backoff
        let lastError = null;
        for (const url of rpcUrls) {
            fastify.log.info('Trying RPC endpoint for deploy:', url);
            const provider = new ethers.JsonRpcProvider(url, network.chain_id);
            const signer = new ethers.Wallet(pk, provider);

            try {
                const { abi, bytecode } = artifact;
                const factory = new ethers.ContractFactory(abi, bytecode, signer);

                // initialSupply needs decimals applied
                const decimals = BigInt(token.decimals);
                const base = BigInt(10) ** decimals;
                const supplyUnits = BigInt(token.initial_supply.replace(/,/g, '')) * base;

                // Log values for debugging initial supply / minted units
                fastify.log.info({ msg: 'Deploying token', tokenId: id, name: token.name, symbol: token.symbol, initial_supply: token.initial_supply, decimals: token.decimals, supplyUnits: supplyUnits.toString(), rpc: url });

                // optional estimateGas attempt (best-effort)
                try {
                    await provider.estimateGas(factory.getDeployTransaction(token.name, token.symbol, Number(token.decimals), supplyUnits, ownerWallet.address));
                } catch (estErr) {
                    fastify.log.warn('estimateGas failed for', url, estErr && estErr.message ? estErr.message : estErr);
                    // if rate-limited, skip to next provider
                    const emsg = estErr && estErr.message ? String(estErr.message) : '';
                    if (emsg.includes('RPC endpoint returned too many errors') || (estErr && estErr.code && String(estErr.code) === '-32002')) {
                        fastify.log.warn('RPC rate-limited during estimateGas, switching endpoint');
                        continue;
                    }
                }

                // Deploy with retries/backoff
                const maxRetries = 4;
                let deployed = false;
                let receipt = null;
                for (let attempt = 0; attempt <= maxRetries; attempt++) {
                    try {
                        fastify.log.info('Sending deploy tx via', url, attempt > 0 ? `(retry ${attempt})` : '');
                        const tx = await factory.deploy(token.name, token.symbol, Number(token.decimals), supplyUnits, ownerWallet.address);
                        receipt = await tx.wait();
                        deployed = true;
                        break;
                    } catch (dErr) {
                        lastError = dErr;
                        const msg = dErr && dErr.message ? String(dErr.message) : String(dErr);
                        fastify.log.error('Deploy attempt failed on', url, msg);
                        // If rate-limited, switch to next endpoint
                        if (msg.includes('RPC endpoint returned too many errors') || msg.includes('-32002') || msg.includes('too many requests')) {
                            fastify.log.warn('RPC rate-limit detected, switching endpoint');
                            break; // break retry loop -> try next rpc
                        }
                        if (attempt === maxRetries) {
                            // exhaust retries for this RPC
                            fastify.log.error('Max retries reached for', url);
                            break;
                        }
                        const backoffMs = Math.pow(2, attempt) * 1000 + Math.floor(Math.random() * 300);
                        fastify.log.info('Retrying after', backoffMs, 'ms');
                        await sleep(backoffMs);
                    }
                }

                if (deployed && receipt) {
                    const contractAddress = receipt.contractAddress || (receipt && receipt.to) || null;
                    await pool.query('UPDATE tokens SET status=?, contract_address=?, deployed_tx_hash=?, updated_at=NOW() WHERE id=?', ['DEPLOYED', contractAddress, receipt.hash, id]);
                    return { ok: true, contractAddress, txHash: receipt.hash };
                }

            } catch (err) {
                lastError = err;
                fastify.log.error('Failed building factory or preparing deploy on', url, err && err.message ? err.message : err);
                // try next rpc url
                continue;
            }
        }

        // If we get here, all RPC endpoints failed
        await pool.query('UPDATE tokens SET status=? WHERE id=?', ['FAILED', id]);
        fastify.log.error('Deployment failed on all RPC endpoints', lastError);
        return reply.code(500).send({ error: 'Deploy failed on all RPC endpoints', details: lastError && lastError.message ? lastError.message : String(lastError) });
    });

    /**
     * POST /api/tokens/:id/markDeployed
     * Mark token as deployed after external wallet deployment
     */
    fastify.post('/api/tokens/:id/markDeployed', async(req, reply) => {
        const { id } = req.params;
        // Accept multiple possible property names from different clients
        const { contractAddress, txHash, deployedTxHash, deployed_tx_hash } = req.body || {};
        const tx = txHash || deployedTxHash || deployed_tx_hash || null;
        if (!contractAddress) return reply.code(400).send({ error: 'contractAddress required' });

        await pool.query(
            'UPDATE tokens SET status=?, contract_address=?, deployed_tx_hash=?, updated_at=NOW() WHERE id=?', ['DEPLOYED', contractAddress, tx, id]
        );
        return { ok: true };
    });

    /**
     * GET /artifact/PlaygroundToken.json
     * Serve compiled artifact for external deployment
     */
    fastify.get('/artifact/PlaygroundToken.json', async(req, reply) => {
        try {
            const buf = await readFile(path.join(__dirname, 'artifacts', 'PlaygroundToken.json'));
            reply.header('Content-Type', 'application/json').send(buf.toString('utf-8'));
        } catch {
            reply.code(404).send({ error: 'Artifact not found. Compile contracts.' });
        }
    });

    /**
     * GET /api/artifact-check
     * Quick artifact sanity endpoint: returns bytecode prefix, lengths and a simple hex-validity check.
     * Use this from the browser or curl to confirm what the server is serving.
     */
    fastify.get('/api/artifact-check', async(req, reply) => {
        try {
            const raw = await readFile(path.join(__dirname, 'artifacts', 'PlaygroundToken.json'), 'utf-8');
            const artifact = JSON.parse(raw);
            const bytecode = String(artifact.bytecode || '');
            const deployed = String(artifact.deployedBytecode || '');
            const has0x = bytecode.startsWith('0x');
            const normalized = has0x ? bytecode.slice(2) : bytecode;
            const isHex = /^[0-9a-fA-F]*$/.test(normalized);

            return {
                ok: true,
                contractName: artifact.contractName || null,
                bytecodePrefix: (has0x ? '0x' : '') + normalized.slice(0, 64),
                bytecodeLength: (has0x ? 2 : 0) + normalized.length,
                deployedBytecodeLength: ((artifact.deployedBytecode || '').startsWith('0x') ? 2 : 0) + String(artifact.deployedBytecode || '').replace(/^0x/, '').length,
                has0xPrefix: has0x,
                isHex
            };
        } catch (e) {
            reply.code(500).send({ ok: false, error: e.message });
        }
    });
}