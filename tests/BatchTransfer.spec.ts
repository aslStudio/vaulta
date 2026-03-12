import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano } from '@ton/core';
import { compile } from '@ton/blueprint';
import '@ton/test-utils';

import { BatchTransfer } from '../wrappers/BatchTransfer';

describe('BatchTransfer', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('BatchTransfer');
    });

    let blockchain: Blockchain;
    let creator: SandboxContract<TreasuryContract>;
    let outsider: SandboxContract<TreasuryContract>;
    let recipient1: SandboxContract<TreasuryContract>;
    let recipient2: SandboxContract<TreasuryContract>;
    let feeCollector: SandboxContract<TreasuryContract>;
    let batch: SandboxContract<BatchTransfer>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        creator = await blockchain.treasury('creator');
        outsider = await blockchain.treasury('outsider');
        recipient1 = await blockchain.treasury('recipient1');
        recipient2 = await blockchain.treasury('recipient2');
        feeCollector = await blockchain.treasury('feeCollector');

        batch = blockchain.openContract(
            BatchTransfer.createFromConfig(
                {
                    creator: creator.address,
                    feeCollector: feeCollector.address,
                    feeBps: 50,
                    status: 0,
                },
                code,
            ),
        );

        const deployResult = await batch.sendDeploy(creator.getSender());
        expect(deployResult.transactions).toHaveTransaction({
            from: creator.address,
            to: batch.address,
            deploy: true,
            success: true,
        });
    });

    it('should execute batch payout once by creator', async () => {
        const items = [
            { to: recipient1.address, amount: toNano('0.1') },
            { to: recipient2.address, amount: toNano('0.2') },
        ];
        const total = items[0].amount + items[1].amount;
        const fee = total * 50n / 10000n;

        const tx = await batch.sendExecBatch(creator.getSender(), items, toNano('0.4'));

        expect(tx.transactions).toHaveTransaction({
            from: creator.address,
            to: batch.address,
            success: true,
        });
        expect(tx.transactions).toHaveTransaction({
            from: batch.address,
            to: recipient1.address,
            value: items[0].amount,
            success: true,
        });
        expect(tx.transactions).toHaveTransaction({
            from: batch.address,
            to: recipient2.address,
            value: items[1].amount,
            success: true,
        });
        expect(tx.transactions).toHaveTransaction({
            from: batch.address,
            to: feeCollector.address,
            value: fee,
            success: true,
        });

        const second = await batch.sendExecBatch(creator.getSender(), items, toNano('0.4'));
        expect(second.transactions).toHaveTransaction({
            from: creator.address,
            to: batch.address,
            success: false,
        });
    });

    it('should reject execution by non-creator', async () => {
        const tx = await batch.sendExecBatch(outsider.getSender(), [{ to: recipient1.address, amount: toNano('0.1') }], toNano('0.2'));

        expect(tx.transactions).toHaveTransaction({
            from: outsider.address,
            to: batch.address,
            success: false,
        });
    });
});
