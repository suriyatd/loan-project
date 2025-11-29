/**
 * Hardhat configuration using Solc 0.8.16 which predates PUSH0 (Shanghai).
 * This ensures no PUSH0 opcodes in bytecode on any EVM version.
 *
 * It also configures the artifacts output path to match the existing
 * `server/artifacts` folder used by the project.
 */
export default {
    solidity: {
        version: '0.8.16',
        settings: {
            optimizer: { enabled: true, runs: 200 }
        }
    },
    paths: {
        artifacts: './server/artifacts',
        sources: './contracts'
    }
};