import {
    Address,
    beginCell,
    Cell,
    Contract,
    ContractABI,
    contractAddress,
    ContractProvider,
    Sender,
    SendMode
} from '@ton/core';

const OP_FUND = 0x46554e44; // "FUND"
const OP_CLAIM = 0x434c4149; // "CLAI"
const OP_CANCEL = 0x43414e43; // "CANC"
const OP_REFUND = 0x52454655; // "REFU"

export type TransferConfig = {
    id: bigint;
    creator: Address;
    recipient: Address;
    mode: number;
    payer?: Address | null;
    funder?: Address | null;
    assetTag: number;
    jettonMaster?: Address | null;
    amount: bigint;
    feeBps: number;
    feeCollector: Address;
    deadline: number;
    status?: number;
};

export function transferConfigToCell(config: TransferConfig): Cell {
    return beginCell()
        .storeUint(config.id, 64)
        .storeAddress(config.creator)
        .storeAddress(config.recipient)
        .storeUint(config.mode, 8)
        .storeAddress(config.payer ?? null)
        .storeAddress(config.funder ?? null)
        .storeUint(config.assetTag, 8)
        .storeAddress(config.jettonMaster ?? null)
        .storeCoins(config.amount)
        .storeUint(config.feeBps, 16)
        .storeAddress(config.feeCollector)
        .storeUint(config.deadline, 32)
        .storeUint(config.status ?? 0, 8)
        .endCell();
}

export class Transfer implements Contract {
    abi: ContractABI = { name: 'Transfer' }

    constructor(readonly address: Address, readonly init?: { code: Cell; data: Cell }) {}

    static createFromAddress(address: Address) {
        return new Transfer(address);
    }

    static createFromConfig(config: TransferConfig, code: Cell, workchain = 0) {
        const data = transferConfigToCell(config);
        const init = { code, data };
        return new Transfer(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender, value: bigint) {
        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendFund(provider: ContractProvider, via: Sender, value: bigint, queryId = 0n) {
        const body = beginCell()
            .storeUint(OP_FUND, 32)
            .storeUint(queryId, 64)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async sendClaim(provider: ContractProvider, via: Sender, value: bigint, queryId = 0n) {
        const body = beginCell()
            .storeUint(OP_CLAIM, 32)
            .storeUint(queryId, 64)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async sendCancel(provider: ContractProvider, via: Sender, value: bigint, queryId = 0n) {
        const body = beginCell()
            .storeUint(OP_CANCEL, 32)
            .storeUint(queryId, 64)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async sendRefund(provider: ContractProvider, via: Sender, value: bigint, queryId = 0n) {
        const body = beginCell()
            .storeUint(OP_REFUND, 32)
            .storeUint(queryId, 64)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async getState(provider: ContractProvider): Promise<{
        id: bigint;
        mode: number;
        assetTag: number;
        status: number;
    }> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_state', []),
            () => provider.get(0x100, []),
            () => provider.get('0x100', []),
        ];
        let res: any;
        let lastErr: unknown;
        for (const t of tries) {
            try {
                res = await t();
                break;
            } catch (e) {
                lastErr = e;
            }
        }
        if (!res) {
            throw lastErr;
        }
        return {
            id: res.stack.readBigNumber(),
            mode: Number(res.stack.readBigNumber()),
            assetTag: Number(res.stack.readBigNumber()),
            status: Number(res.stack.readBigNumber()),
        };
    }
}
