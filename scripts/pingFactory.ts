import { Address } from '@ton/core';
import { NetworkProvider } from '@ton/blueprint';
import { loadDeployments } from './_deployments';
import { TransferFactory } from '../wrappers/TransferFactory';

export async function run(provider: NetworkProvider) {
    const dep = loadDeployments('testnet');
    const factory = provider.open(TransferFactory.createFromAddress(Address.parse(dep.contracts.TransferFactory)));

    const res = await factory.getPing(); // добавим ниже в wrapper
    console.log('ping =', res);
}
