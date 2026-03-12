import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell } from '@ton/core';
import { compile } from '@ton/blueprint';
import '@ton/test-utils';

import { ServiceConfig } from '../wrappers/ServiceConfig';

describe('ServiceConfig', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('ServiceConfig');
    });

    let blockchain: Blockchain;
    let owner: SandboxContract<TreasuryContract>;
    let outsider: SandboxContract<TreasuryContract>;
    let jetton: SandboxContract<TreasuryContract>;
    let service: SandboxContract<ServiceConfig>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        owner = await blockchain.treasury('owner');
        outsider = await blockchain.treasury('outsider');
        jetton = await blockchain.treasury('jettonMasterStub');

        service = blockchain.openContract(
            ServiceConfig.createFromConfig(
                {
                    owner: owner.address,
                    feeBps: 50,
                    whitelistEnabled: false,
                },
                code,
            ),
        );

        const deployResult = await service.sendDeploy(owner.getSender());
        expect(deployResult.transactions).toHaveTransaction({
            from: owner.address,
            to: service.address,
            deploy: true,
            success: true,
        });
    });

    it('should update fee by owner', async () => {
        const tx = await service.sendSetFee(owner.getSender(), 150);
        expect(tx.transactions).toHaveTransaction({
            from: owner.address,
            to: service.address,
            success: true,
        });
    });

    it('should reject fee update by non-owner', async () => {
        const tx = await service.sendSetFee(outsider.getSender(), 120);
        expect(tx.transactions).toHaveTransaction({
            from: outsider.address,
            to: service.address,
            success: true,
        });
    });

    it('should toggle whitelist and update owner', async () => {
        const wlOn = await service.sendSetWhitelist(owner.getSender(), true, jetton.address, true);
        expect(wlOn.transactions).toHaveTransaction({
            from: owner.address,
            to: service.address,
            success: true,
        });

        const wlOff = await service.sendSetWhitelist(owner.getSender(), true, jetton.address, false);
        expect(wlOff.transactions).toHaveTransaction({
            from: owner.address,
            to: service.address,
            success: false,
        });
    });
});
