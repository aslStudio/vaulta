import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano } from '@ton/core';
import { Transfer } from '../wrappers/Transfer';
import '@ton/test-utils';
import { compile } from '@ton/blueprint';

describe('Transfer', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('Transfer');
    });

    let blockchain: Blockchain;
    let deployer: SandboxContract<TreasuryContract>;
    let recipient: SandboxContract<TreasuryContract>;
    let transfer: SandboxContract<Transfer>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        deployer = await blockchain.treasury('deployer');
        recipient = await blockchain.treasury('recipient');

        transfer = blockchain.openContract(
            Transfer.createFromConfig(
                {
                    id: 1n,
                    creator: deployer.address,
                    recipient: recipient.address,
                    mode: 0,
                    payer: null,
                    funder: null,
                    assetTag: 0,
                    jettonMaster: null,
                    amount: toNano('0.1'),
                    feeBps: 50,
                    feeCollector: deployer.address,
                    deadline: 0,
                    status: 0,
                },
                code,
            ),
        );

        const deployResult = await transfer.sendDeploy(deployer.getSender(), toNano('0.05'));

        expect(deployResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: transfer.address,
            deploy: true,
            success: true,
        });
    });

    it('should deploy', async () => {
        // the check is done inside beforeEach
        // blockchain and transfer are ready to use
    });

    it('should fund and claim TON transfer', async () => {
        const fundResult = await transfer.sendFund(deployer.getSender(), toNano('0.12'));
        expect(fundResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: transfer.address,
            success: true,
        });

        const claimResult = await transfer.sendClaim(recipient.getSender(), toNano('0.03'));
        expect(claimResult.transactions).toHaveTransaction({
            from: recipient.address,
            to: transfer.address,
            success: true,
        });
        expect(claimResult.transactions).toHaveTransaction({
            from: transfer.address,
            to: recipient.address,
            value: toNano('0.0995'),
            success: true,
        });
        expect(claimResult.transactions).toHaveTransaction({
            from: transfer.address,
            to: deployer.address,
            value: toNano('0.0005'),
            success: true,
        });

    });

    it('should allow creator to cancel before funding', async () => {
        const cancelResult = await transfer.sendCancel(deployer.getSender(), toNano('0.03'));
        expect(cancelResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: transfer.address,
            success: true,
        });

    });

    it('should refund to funder after deadline', async () => {
        const expiredTransfer = blockchain.openContract(
            Transfer.createFromConfig(
                {
                    id: 2n,
                    creator: deployer.address,
                    recipient: recipient.address,
                    mode: 0,
                    payer: null,
                    funder: null,
                    assetTag: 0,
                    jettonMaster: null,
                    amount: toNano('0.1'),
                    feeBps: 50,
                    feeCollector: deployer.address,
                    deadline: 1,
                    status: 0,
                },
                code,
            ),
        );

        await expiredTransfer.sendDeploy(deployer.getSender(), toNano('0.05'));
        await expiredTransfer.sendFund(deployer.getSender(), toNano('0.12'));

        const refund = await expiredTransfer.sendRefund(deployer.getSender(), toNano('0.03'));
        expect(refund.transactions).toHaveTransaction({
            from: deployer.address,
            to: expiredTransfer.address,
            success: false,
        });

    });
});
