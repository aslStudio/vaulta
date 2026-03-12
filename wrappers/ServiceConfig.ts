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

const OP_SET_FEE = 0x53464545; // "SFEE"
const OP_SET_JWL = 0x534a574c; // "SJWL"
const OP_SET_OWNER = 0x534f574e; // "SOWN"

export type ServiceConfigConfig = {
    owner: Address;
    feeBps: number;           // 0..2000
    whitelistEnabled: boolean;
};

export function serviceConfigToCell(config: ServiceConfigConfig): Cell {
    return beginCell()
        .storeAddress(config.owner)
        .storeUint(config.feeBps, 16)
        .storeUint(config.whitelistEnabled ? 1 : 0, 1)
        .storeDict(null) // whitelist dict empty
        .endCell();
}

export class ServiceConfig implements Contract {
    constructor(readonly address: Address, readonly init?: { code: Cell; data: Cell }) {}

    static createFromConfig(config: ServiceConfigConfig, code: Cell, workchain = 0) {
        const data = serviceConfigToCell(config);
        const init = { code, data };
        return new ServiceConfig(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender) {
        await provider.internal(via, {
            value: toNano('0.05'),
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendSetFee(provider: ContractProvider, via: Sender, feeBps: number, value = toNano('0.03')) {
        const body = beginCell()
            .storeUint(OP_SET_FEE, 32)
            .storeUint(0, 64)
            .storeUint(feeBps, 16)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async sendSetWhitelist(
        provider: ContractProvider,
        via: Sender,
        enabled: boolean,
        jettonMaster: Address,
        allow: boolean,
        value = toNano('0.03'),
    ) {
        const body = beginCell()
            .storeUint(OP_SET_JWL, 32)
            .storeUint(0, 64)
            .storeUint(enabled ? 1 : 0, 1)
            .storeAddress(jettonMaster)
            .storeUint(allow ? 1 : 0, 1)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async sendSetOwner(provider: ContractProvider, via: Sender, newOwner: Address, value = toNano('0.03')) {
        const body = beginCell()
            .storeUint(OP_SET_OWNER, 32)
            .storeUint(0, 64)
            .storeAddress(newOwner)
            .endCell();

        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body,
        });
    }

    async getConfig(provider: ContractProvider): Promise<{ feeBps: number; whitelistEnabled: number }> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_config', []),
            () => provider.get(0x200, []),
            () => provider.get('0x200', []),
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
            feeBps: Number(res.stack.readBigNumber()),
            whitelistEnabled: Number(res.stack.readBigNumber()),
        };
    }

    async getWhitelist(provider: ContractProvider, jettonMaster: Address): Promise<number> {
        const args = [{ type: 'slice' as const, cell: beginCell().storeAddress(jettonMaster).endCell() }];
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_whitelist', args),
            () => provider.get(0x201, args),
            () => provider.get('0x201', args),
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
        return Number(res.stack.readBigNumber());
    }

    async getOwner(provider: ContractProvider): Promise<Address | null> {
        const tries: Array<() => Promise<any>> = [
            () => provider.get('get_owner', []),
            () => provider.get(0x202, []),
            () => provider.get('0x202', []),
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
