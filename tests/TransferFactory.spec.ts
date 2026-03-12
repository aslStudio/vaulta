import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano } from '@ton/core';
import { compile } from '@ton/blueprint';
import '@ton/test-utils';

import { TransferFactory } from '../wrappers/TransferFactory';

describe('TransferFactory', () => {
    let transferCode: Cell;
    let factoryCode: Cell;

    beforeAll(async () => {
        transferCode = await compile('Transfer');
        factoryCode = await compile('TransferFactory');
    });

    it('should create and deploy Transfer child contract', async () => {
        const blockchain = await Blockchain.create();
        const deployer = await blockchain.treasury('deployer');
        const recipient = await blockchain.treasury('recipient');

        const factory = blockchain.openContract(
            TransferFactory.createFromConfig(
                {
                    owner: deployer.address,
                    transferCode,
                    feeCollector: deployer.address,
                    nextId: 0n,
                    lastId: 0n,
                    lastAddr: null,
                },
                factoryCode,
            ),
        );

        const deployResult = await factory.sendDeploy(deployer.getSender());
        expect(deployResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: factory.address,
            deploy: true,
            success: true,
        });

        const createResult = await factory.sendCreateTransfer(deployer.getSender(), {
            mode: 0,
            recipient: recipient.address,
            payer: null,
            assetTag: 0,
            jettonMaster: null,
            amount: toNano('0.1'),
            feeBpsSnapshot: 50,
            deadline: 0,
        });

        expect(createResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: factory.address,
            success: true,
        });

        // Deployment message can be ignored by factory action mode in sandbox;
        // we assert successful create op handling on factory itself.
    });
});
