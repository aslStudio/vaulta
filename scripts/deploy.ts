import { NetworkProvider, compile } from '@ton/blueprint';

import { FeeCollector } from '../wrappers/FeeCollector';
import { ServiceConfig } from '../wrappers/ServiceConfig';
import { TransferFactory } from '../wrappers/TransferFactory';
import { BatchTransfer } from '../wrappers/BatchTransfer';

import { saveDeployments } from './_deployments';

export async function run(provider: NetworkProvider) {
    const sender = provider.sender();
    const owner = sender.address!;
    if (!owner) throw new Error('Sender address is undefined');

    const feeCollectorCode = await compile('FeeCollector');
    const serviceConfigCode = await compile('ServiceConfig');
    const transferCode = await compile('Transfer');
    const factoryCode = await compile('TransferFactory');
    const batchCode = await compile('BatchTransfer');

    const collector = provider.open(
        FeeCollector.createFromConfig({ owner }, feeCollectorCode)
    );
    await collector.sendDeploy(sender);
    await provider.waitForDeploy(collector.address);

    const config = provider.open(
        ServiceConfig.createFromConfig(
            { owner: sender.address, feeBps: 50, whitelistEnabled: false },
            serviceConfigCode
        )
    );
    await config.sendDeploy(sender);
    await provider.waitForDeploy(config.address);

    const factory = provider.open(
        TransferFactory.createFromConfig(
            {
                owner: sender.address,
                transferCode,
                feeCollector: collector.address,
                nextId: 0n,
                lastId: 0n,
                lastAddr: null,
            },
            factoryCode
        )
    );
    await factory.sendDeploy(sender);
    await provider.waitForDeploy(factory.address);

    const batch = provider.open(
        BatchTransfer.createFromConfig(
            { creator: owner, feeCollector: collector.address, feeBps: 50, status: 0 },
            batchCode
        )
    );
    await batch.sendDeploy(sender);
    await provider.waitForDeploy(batch.address);

    console.log('✅ DEPLOY SUCCESS');
    console.log('FeeCollector:', collector.address.toString());
    console.log('ServiceConfig:', config.address.toString());
    console.log('TransferFactory:', factory.address.toString());
    console.log('BatchTransfer:', batch.address.toString());

    // ✅ Сохраняем адреса в deployments/<network>.json
    // Blueprint в интерактиве даёт выбор сети, но в скрипте мы не знаем его напрямую.
    // Поэтому сохраняем в "testnet" — раз ты сейчас работаешь там.
    // Если позже будешь деплоить в mainnet — просто поменяешь на "mainnet".
    const network = 'testnet';

    saveDeployments(network, {
        network,
        wallet: owner.toString(),
        contracts: {
            FeeCollector: collector.address.toString(),
            ServiceConfig: config.address.toString(),
            TransferFactory: factory.address.toString(),
            BatchTransfer: batch.address.toString(),
        },
    });

    console.log(`✅ Saved deployments to deployments/${network}.json`);
}
