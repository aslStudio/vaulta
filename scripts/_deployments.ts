import * as fs from 'fs'
import * as path from 'path'

export type Deployments = {
    network: string
    wallet: string
    contracts: Record<string, string>
}

export function deploymentsPath(network: string) {
    return path.join(process.cwd(), 'deployments', `${network}.json`)
}

export function saveDeployments(network: string, data: Deployments) {
    const p = deploymentsPath(network)
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8')
}

export function loadDeployments(network: string): Deployments {
    const p = deploymentsPath(network)
    if (!fs.existsSync(p)) {
        throw new Error(
            `Deployments file not found: ${p}\n` +
            `Run "npx blueprint run deploy" first to generate it.`
        )
    }
    return JSON.parse(fs.readFileSync(p, 'utf-8'))
}
