import { NetworkProvider, compile } from '@ton/blueprint';
import { TransferFactory } from '../wrappers/TransferFactory';
import { loadDeployments, saveDeployments } from './_deployments';
import { Address } from '@ton/core';

export async function run(provider: NetworkProvider) {
    const sender = provider.sender();
    const owner = sender.address!;
    if (!owner) throw new Error('Sender address is undefined');

    const network = 'testnet';

    // Берём уже задеплоенные FeeCollector и ServiceConfig из deployments
    const dep = loadDeployments(network);

    const feeCollector = Address.parse(dep.contracts.FeeCollector);

    const transferCode = await compile('Transfer');
    const factoryCode = await compile('TransferFactory');

    const factory = provider.open(
        TransferFactory.createFromConfig(
            {
                owner,
                transferCode,
                feeCollector,
                nextId: BigInt(Date.now()) & ((1n << 64n) - 1n),

                // NEW поля
                lastId: 0n,
                lastAddr: null,
            },
            factoryCode
        )
    );

    // Deploy
    await factory.sendDeploy(sender);
    await provider.waitForDeploy(factory.address);

    console.log('✅ TransferFactory deployed at:', factory.address.toString());
    console.log(`Tonscan: https://testnet.tonscan.org/address/${factory.address.toString()}`);

    // Обновляем deployments/testnet.json
    saveDeployments(network, {
        ...dep,
        wallet: owner.toString(),
        contracts: {
            ...dep.contracts,
            TransferFactory: factory.address.toString(),
        },
    });

    console.log(`✅ Updated deployments/${network}.json`);
}
