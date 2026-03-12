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

export type TransferFactoryConfig = {
    owner: Address;
    transferCode: Cell;
    feeCollector: Address;
    nextId: bigint;

    lastId?: bigint;
    lastAddr?: Address | null;
};

export type CreateTransferArgs = {
    mode: number;
    recipient: Address;
    payer?: Address | null;
    assetTag: number;
    jettonMaster?: Address | null;
    amount: bigint;
    feeBpsSnapshot: number;
    deadline: number;
};

export function transferFactoryConfigToCell(config: TransferFactoryConfig): Cell {
    return beginCell()
        .storeAddress(config.owner)
        .storeRef(config.transferCode)
        .storeAddress(config.feeCollector)
        .storeUint(config.nextId, 64)
        .storeUint(config.lastId ?? 0n, 64)
        .storeAddress(config.lastAddr ?? null)
        .endCell();
}

export class TransferFactory implements Contract {
    constructor(readonly address: Address, readonly init?: { code: Cell; data: Cell }) {}

    static createFromConfig(config: TransferFactoryConfig, code: Cell, workchain = 0) {
        const data = transferFactoryConfigToCell(config);
        const init = { code, data };
        return new TransferFactory(contractAddress(workchain, init), init);
    }

    static createFromAddress(address: Address) {
        return new TransferFactory(address);
    }

    async sendDeploy(provider: ContractProvider, via: Sender) {
        await provider.internal(via, {
            value: toNano('0.2'),
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
            bounce: false,
        });
    }

    async sendCreateTransfer(provider: ContractProvider, via: Sender, args: CreateTransferArgs) {
        const OP_CREATE_TRANSFER = 0x5452414e; // "TRAN"
        if (args.assetTag !== 0) {
            throw new Error('Only TON transfers are supported right now (assetTag must be 0)');
        }
        if (args.feeBpsSnapshot < 0 || args.feeBpsSnapshot > 2000) {
            throw new Error('feeBpsSnapshot must be between 0 and 2000');
        }
        if (args.amount <= 0n) {
            throw new Error('amount must be greater than 0');
        }

        const body = beginCell()
            .storeUint(OP_CREATE_TRANSFER, 32)
            .storeUint(0, 64) // query_id
            .storeUint(args.mode, 8)
            .storeAddress(args.recipient)
            .storeAddress(args.payer ?? null)
            .storeUint(args.assetTag, 8)
            .storeAddress(args.jettonMaster ?? null)
            .storeCoins(args.amount)
            .storeUint(args.feeBpsSnapshot, 16)
            .storeUint(args.deadline, 32)
            .endCell();

        await provider.internal(via, {
            value: toNano('0.2'),
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async getPing(provider: ContractProvider): Promise<bigint> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_ping', []),
            () => provider.get(0x500, []),
            () => provider.get('0x500', []),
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
        return res.stack.readBigNumber();
    }

    async getLast(provider: ContractProvider): Promise<{ address: Address | null; id: bigint }> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_last', []),
            () => provider.get(0x410, []),
            () => provider.get('0x410', []),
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
        const addrCell = res.stack.readCell();
        const id = res.stack.readBigNumber();

        const address = addrCell.beginParse().loadAddress(); // Address | null
        return { address, id };
    }
}
