import { Address, toNano } from '@ton/core'
import { NetworkProvider } from '@ton/blueprint'

import { TransferFactory } from '../wrappers/TransferFactory'

import { loadDeployments } from './_deployments'

export async function run(provider: NetworkProvider) {
    const sender = provider.sender();

    const network = 'testnet';
    const dep = loadDeployments(network);

    const factoryAddress = Address.parse(dep.contracts.TransferFactory);
    const factory = provider.open(TransferFactory.createFromAddress(factoryAddress));

    const recipient = sender.address!;
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    await factory.sendCreateTransfer(sender, {
        mode: 0,
        recipient,
        payer: null,
        assetTag: 0,
        jettonMaster: null,
        amount: toNano('0.2'),
        feeBpsSnapshot: 50,
        deadline,
    });

    console.log('✅ CreateTransfer sent');
    console.log('Factory:', dep.contracts.TransferFactory);
}
