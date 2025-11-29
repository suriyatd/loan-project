import fs from 'fs/promises';
import path from 'path';
import { ethers } from 'ethers';

async function main() {
    const artifactPath = path.resolve(process.cwd(), 'server', 'artifacts', 'PlaygroundToken.json');
    console.log('Reading artifact from', artifactPath);
    const raw = await fs.readFile(artifactPath, 'utf-8');
    const artifact = JSON.parse(raw);

    const bytecode = String(artifact.bytecode || '');
    const deployed = String(artifact.deployedBytecode || '');
    const has0x = bytecode.startsWith('0x');
    const normalized = has0x ? bytecode.slice(2) : bytecode;
    const isHex = /^[0-9a-fA-F]*$/.test(normalized);

    console.log({ contractName: artifact.contractName || null });
    console.log('bytecode length:', (has0x ? 2 : 0) + normalized.length);
    console.log('deployedBytecode length:', ((deployed || '').startsWith('0x') ? 2 : 0) + String(deployed || '').replace(/^0x/, '').length);
    console.log('has0xPrefix:', has0x, 'isHex:', isHex);
    console.log('bytecode head:', (has0x ? '0x' : '') + normalized.slice(0, 128));

    // RPC endpoints: support a comma-separated list via RPC_URLS or a single RPC_URL.
    // Example: RPC_URLS="https://node1... , https://node2..."
    const rpcListRaw = process.env.RPC_URLS || process.env.RPC_URL || 'http://127.0.0.1:8545';
    const rpcList = rpcListRaw.split(',').map((s) => s.trim()).filter(Boolean);

    let currentRpcIndex = 0;

    function makeProvider(idx = 0) {
        const url = rpcList[idx % rpcList.length];
        return { url, provider: new ethers.JsonRpcProvider(url) };
    }

    // Helper: sleep ms
    const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

    console.log('Configured RPC endpoints:', rpcList);

    // Obtain a signer. Prefer a deployer private key (DEPLOYER_PK) so signers remain valid across providers.
    const deployerPk = process.env.DEPLOYER_PK;

    async function makeSignerForProvider(p) {
        if (deployerPk) {
            return new ethers.Wallet(deployerPk, p);
        }
        try {
            const s = p.getSigner ? p.getSigner(0) : null;
            if (s) {
                // validate
                await s.getAddress();
                return s;
            }
        } catch (_e) {
            // fallback to listAccounts
            try {
                const addrs = await p.listAccounts();
                if (addrs.length === 0) throw new Error('No accounts available on provider');
                return p.getSigner(addrs[0]);
            } catch (e) {
                throw new Error('Could not construct signer for provider: ' + e.message);
            }
        }
        throw new Error('Could not construct signer for provider');
    }

    // Prepare constructor args (sample values) - adjust as needed
    const name = process.env.TOKEN_NAME || 'R Coin';
    const symbol = process.env.TOKEN_SYMBOL || 'RC';
    const decimals = Number(process.env.TOKEN_DECIMALS || 18);
    const initialSupplyRaw = String(process.env.TOKEN_INITIAL_SUPPLY || '1000000');
    const initialSupply = BigInt(initialSupplyRaw.replace(/,/g, '')) * (10n ** BigInt(decimals));
    // owner will be resolved per-provider below (so we can use signer or DEPLOYER_PK)
    let ownerEnv = process.env.TOKEN_OWNER || null;

    console.log('Constructor args (owner will be resolved per-provider):', { name, symbol, decimals, initialSupply: initialSupply.toString(), ownerEnv });

    // Build factory and attempt deploy with provider rotation and retry/backoff
    // We'll try each RPC in order; on rate-limit style errors we'll rotate to the next and retry.
    async function attemptDeployOnRpcList() {
        for (let attemptRpc = 0; attemptRpc < rpcList.length; attemptRpc++) {
            const { url, provider: p } = makeProvider(attemptRpc);
            console.log('Trying RPC endpoint:', url);

            let signerForThisProvider;
            try {
                signerForThisProvider = await makeSignerForProvider(p);
                console.log('Using signer with provider:', url);
            } catch (e) {
                console.warn('Could not prepare signer for provider', url, e.message || e);
                continue; // try next RPC
            }

            // resolve owner address for constructor
            let owner;
            try {
                if (ownerEnv) owner = ownerEnv;
                else if (deployerPk) owner = new ethers.Wallet(deployerPk).address;
                else {
                    // signerForThisProvider may be a Wallet or a Signer
                    owner = await signerForThisProvider.getAddress();
                }
            } catch (e) {
                console.warn('Could not resolve owner address for provider', url, e.message || e);
                continue; // try next RPC
            }

            try {
                const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, signerForThisProvider);
                const deployTx = factory.getDeployTransaction(name, symbol, decimals, initialSupply, owner);
                console.log('Deploy tx data length:', deployTx.data ? deployTx.data.length : 0);

                // estimateGas with retries
                let gasEstimate;
                try {
                    gasEstimate = await p.estimateGas(deployTx);
                    console.log('estimateGas success:', gasEstimate.toString());
                } catch (estErr) {
                    console.error('estimateGas failed on', url, estErr && estErr.message ? estErr.message : estErr);
                    if (estErr && (String(estErr.message).includes('RPC endpoint returned too many errors') || (estErr.code && String(estErr.code) === '-32002'))) {
                        console.warn('Rate-limited by RPC, will try next endpoint');
                        continue; // try next RPC
                    }
                }

                // Attempt deploy with simple retry/backoff loop on transient RPC errors
                const maxRetries = 4;
                let lastErr = null;
                for (let r = 0; r <= maxRetries; r++) {
                    try {
                        console.log('Attempting deploy (sending tx) via', url, r > 0 ? `(retry ${r})` : '');
                        const contract = await factory.deploy(name, symbol, decimals, initialSupply, owner);
                        const tx = contract.deploymentTransaction ? contract.deploymentTransaction() : null;
                        console.log('tx hash:', tx ? tx.hash : 'unknown');
                        console.log('waiting for deployment...');
                        const receipt = await contract.waitForDeployment();
                        console.log('Deployed at', await contract.getAddress());
                        console.log('Receipt:', receipt);
                        return { success: true, url };
                    } catch (dErr) {
                        lastErr = dErr;
                        const msg = dErr && dErr.message ? String(dErr.message) : String(dErr);
                        console.error('Deploy attempt failed:', msg);
                        // If error indicates RPC rate limiting, give up on this RPC and move to next
                        if (msg.includes('RPC endpoint returned too many errors') || msg.includes('-32002') || msg.includes('too many requests')) {
                            console.warn('RPC rate-limit detected, switching endpoint');
                            break; // break retry loop and try next RPC
                        }
                        // otherwise exponential backoff then retry
                        const backoffMs = Math.pow(2, r) * 1000 + Math.floor(Math.random() * 300);
                        console.log('Retrying after', backoffMs, 'ms');
                        await sleep(backoffMs);
                    }
                }
                // if we reach here, we finished retries for this RPC without success
                console.error('All retries exhausted for RPC', url, 'last error:', lastErr);
            } catch (err) {
                console.error('Failed building factory or preparing deploy on', url, err && err.message ? err.message : err);
            }
        }
        return { success: false };
    }

    const result = await attemptDeployOnRpcList();
    if (!result.success) {
        throw new Error('Deployment failed on all configured RPC endpoints');
    }
}

main().catch((err) => {
    console.error('Script failed:', err);
    process.exit(1);
});