import {
    Address,
    beginCell,
    Cell,
    Contract,
    contractAddress,
    ContractProvider,
    Sender,
    SendMode,
    toNano,
} from '@ton/core';

const OP_EXEC_BATCH = 0x45584254; // "EXBT"

export type BatchTransferConfig = {
    creator: Address;
    feeCollector: Address;
    feeBps: number;  // uint16
    status: number;  // uint8
};

export function batchTransferConfigToCell(config: BatchTransferConfig): Cell {
    return beginCell()
        .storeAddress(config.creator)
        .storeAddress(config.feeCollector)
        .storeUint(config.feeBps, 16)
        .storeUint(config.status, 8)
        .endCell();
}

export class BatchTransfer implements Contract {
    constructor(readonly address: Address, readonly init?: { code: Cell; data: Cell }) {}

    static createFromConfig(config: BatchTransferConfig, code: Cell, workchain = 0) {
        const data = batchTransferConfigToCell(config);
        const init = { code, data };
        return new BatchTransfer(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender) {
        await provider.internal(via, {
            value: toNano('0.05'),
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendExecBatch(
        provider: ContractProvider,
        via: Sender,
        items: { to: Address; amount: bigint }[],
        value: bigint,
    ) {
        const b = beginCell().storeUint(OP_EXEC_BATCH, 32).storeUint(0, 64).storeUint(items.length, 16);
        for (const item of items) {
            b.storeAddress(item.to).storeCoins(item.amount);
        }

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: b.endCell(),
        });
    }
}
