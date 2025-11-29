import { readFileSync } from 'fs';
const artifactRaw = readFileSync('./server/artifacts/PlaygroundToken.json', 'utf-8');
const artifact = JSON.parse(artifactRaw);
const bytecode = artifact.bytecode;

console.log('=== Analyzing context around PUSH0 opcodes ===\n');

const positions = [70, 88, 1255, 1315];

for (const pos of positions) {
    console.log(`\n--- Instruction position ${pos} (byte offset ${pos*2}) ---`);
    const start = Math.max(0, pos - 5);
    const end = Math.min(Math.ceil(bytecode.length / 2), pos + 6);

    for (let i = start; i < end; i++) {
        const pair = bytecode.substr(i * 2, 2).toUpperCase();
        const opcodeMap = {
            '60': 'PUSH1',
            '61': 'PUSH2',
            '62': 'PUSH3',
            '63': 'PUSH4',
            '56': 'JUMP',
            '57': 'JUMPI',
            '5F': 'PUSH0',
            '5B': 'JUMPDEST',
            '84': 'DUP5',
            '82': 'DUP3',
            '81': 'DUP2',
            '80': 'DUP1',
            '01': 'ADD',
            '02': 'MUL',
            '03': 'SUB',
            '05': 'DIV'
        };
        const opcode = opcodeMap[pair] || pair;
        const mark = i === pos ? ' <<<<< PUSH0 HERE' : '';
        console.log(`  Instr ${i.toString().padStart(4)}: 0x${pair} (${opcode})${mark}`);
    }
}