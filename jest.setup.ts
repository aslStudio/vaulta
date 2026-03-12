import { buildAllTact } from '@ton/blueprint';
import { execSync } from 'child_process';

export default async function () {
    await buildAllTact();
    execSync('npm run build', { stdio: 'inherit' });
}
