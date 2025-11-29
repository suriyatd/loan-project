import { readFileSync } from 'fs';
const artifactRaw = readFileSync('./server/artifacts/PlaygroundToken.json', 'utf-8');
const artifact = JSON.parse(artifactRaw);
const bytecode = artifact.bytecode;
const deployed = artifact.deployedBytecode;

// Parse bytecode as pairs of hex digits
const pairs = [];
for (let i = 0; i < bytecode.length; i += 2) {
    pairs.push(bytecode.substr(i, 2).toUpperCase());
}

console.log('=== Checking INITCODE (bytecode) ===');
let push0Count = 0;
for (let i = 0; i < pairs.length; i++) {
    if (pairs[i] === '5F') {
        const ctx1 = i > 0 ? pairs[i - 1] : '?';
        const ctx2 = i < pairs.length - 1 ? pairs[i + 1] : '?';
        console.log(`PUSH0 (5F) found at instruction ${i}: ${ctx1} > 5F > ${ctx2}`);
        push0Count++;
    }
}
console.log(`Total PUSH0 instructions in initcode: ${push0Count}`);

console.log('\n=== Checking DEPLOYED BYTECODE ===');
const deployedPairs = [];
for (let i = 0; i < deployed.length; i += 2) {
    deployedPairs.push(deployed.substr(i, 2).toUpperCase());
}
let push0CountDeployed = 0;
for (let i = 0; i < deployedPairs.length; i++) {
    if (deployedPairs[i] === '5F') {
        const ctx1 = i > 0 ? deployedPairs[i - 1] : '?';
        const ctx2 = i < deployedPairs.length - 1 ? deployedPairs[i + 1] : '?';
        console.log(`PUSH0 (5F) found at instruction ${i}: ${ctx1} > 5F > ${ctx2}`);
        push0CountDeployed++;
    }
}
console.log(`Total PUSH0 instructions in deployed: ${push0CountDeployed}`);

if (push0Count === 0 && push0CountDeployed === 0) {
    console.log('\n✅ SUCCESS: No PUSH0 opcode detected!');
} else {
    console.log('\n⚠️  PUSH0 opcodes found');
}