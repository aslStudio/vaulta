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

const OP_WITHDRAW_TON = 0x57544844; // "WTHD"

export type FeeCollectorConfig = {
    owner: Address;
};

export function feeCollectorConfigToCell(config: FeeCollectorConfig): Cell {
    return beginCell()
        .storeAddress(config.owner)
        .endCell();
}

export class FeeCollector implements Contract {
    constructor(readonly address: Address, readonly init?: { code: Cell; data: Cell }) {}

    static createFromConfig(config: FeeCollectorConfig, code: Cell, workchain = 0) {
        const data = feeCollectorConfigToCell(config);
        const init = { code, data };
        return new FeeCollector(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender) {
        await provider.internal(via, {
            value: toNano('0.05'),
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendWithdrawTon(
        provider: ContractProvider,
        via: Sender,
        to: Address,
        amount: bigint,
        value = toNano('0.03'),
    ) {
        const body = beginCell()
            .storeUint(OP_WITHDRAW_TON, 32)
            .storeUint(0, 64)
            .storeAddress(to)
            .storeCoins(amount)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async getOwner(provider: ContractProvider): Promise<Address | null> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_owner', []),
            () => provider.get(0x300, []),
            () => provider.get('0x300', []),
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
        return res.stack.readAddressOpt();
    }
}
