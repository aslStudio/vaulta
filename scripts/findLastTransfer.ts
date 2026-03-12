import { Address } from '@ton/core';
import { NetworkProvider } from '@ton/blueprint';
import { TransferFactory } from '../wrappers/TransferFactory';
import { loadDeployments } from './_deployments';

export async function run(provider: NetworkProvider) {
    const network = 'testnet';
    const dep = loadDeployments(network);

    const factoryAddress = Address.parse(dep.contracts.TransferFactory);
    const factory = provider.open(TransferFactory.createFromAddress(factoryAddress));

    const last = await factory.getLast();

    console.log('✅ Last Transfer:');
    console.log('Address:', last.address ? last.address.toString() : 'addr_none');
    console.log('ID:', last.id.toString());
}
