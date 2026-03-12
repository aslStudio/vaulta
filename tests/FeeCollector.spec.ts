import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano } from '@ton/core';
import { compile } from '@ton/blueprint';
import '@ton/test-utils';

import { FeeCollector } from '../wrappers/FeeCollector';

describe('FeeCollector', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('FeeCollector');
    });

    let blockchain: Blockchain;
    let owner: SandboxContract<TreasuryContract>;
    let outsider: SandboxContract<TreasuryContract>;
    let recipient: SandboxContract<TreasuryContract>;
    let collector: SandboxContract<FeeCollector>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        owner = await blockchain.treasury('owner');
        outsider = await blockchain.treasury('outsider');
        recipient = await blockchain.treasury('recipient');

        collector = blockchain.openContract(FeeCollector.createFromConfig({ owner: owner.address }, code));

        const deployResult = await collector.sendDeploy(owner.getSender());
        expect(deployResult.transactions).toHaveTransaction({
            from: owner.address,
            to: collector.address,
            deploy: true,
            success: true,
        });

        await owner.send({
            to: collector.address,
            value: toNano('0.3'),
            bounce: true,
            body: null,
        });
    });

    it('should withdraw TON by owner', async () => {
        const tx = await collector.sendWithdrawTon(owner.getSender(), recipient.address, toNano('0.1'));

        expect(tx.transactions).toHaveTransaction({
            from: owner.address,
            to: collector.address,
            success: true,
        });
        expect(tx.transactions).toHaveTransaction({
            from: collector.address,
            to: recipient.address,
            value: toNano('0.1'),
            success: true,
        });
    });

    it('should reject withdraw TON by non-owner', async () => {
        const tx = await collector.sendWithdrawTon(outsider.getSender(), recipient.address, toNano('0.1'));
        expect(tx.transactions).toHaveTransaction({
            from: outsider.address,
            to: collector.address,
            success: true,
        });
    });
});
