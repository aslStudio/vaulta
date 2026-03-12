import { toNano } from '@ton/core';
import { Transfer } from '../wrappers/Transfer';
import { compile, NetworkProvider } from '@ton/blueprint';

export async function run(provider: NetworkProvider) {
    const senderAddress = provider.sender().address;
    if (!senderAddress) {
        throw new Error('Sender address is undefined');
    }

    const transfer = provider.open(
        Transfer.createFromConfig(
            {
                id: 1n,
                creator: senderAddress,
                recipient: senderAddress,
                mode: 0,
                payer: null,
                funder: null,
                assetTag: 0,
                jettonMaster: null,
                amount: toNano('0.1'),
                feeBps: 50,
                feeCollector: senderAddress,
                deadline: 0,
                status: 0,
            },
            await compile('Transfer'),
        ),
    );

    await transfer.sendDeploy(provider.sender(), toNano('0.05'));

    await provider.waitForDeploy(transfer.address);

    // run methods on `transfer`
}
