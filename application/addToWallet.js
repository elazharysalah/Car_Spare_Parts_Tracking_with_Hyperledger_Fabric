const { Wallets } = require('fabric-network');
const fs = require('fs');
const path = require('path');

async function main() {
    try {
        const walletPath = path.join(process.cwd(), 'wallet');
        const wallet = await Wallets.newFileSystemWallet(walletPath);
        console.log(`Wallet path: ${walletPath}`);

        const credPath = path.join(__dirname, '..', 'network', 'crypto-config', 'peerOrganizations', 'org1.example.com', 'users', 'User1@org1.example.com', 'msp');
        const certPath = path.join(credPath, 'signcerts', 'User1@org1.example.com-cert.pem');

        // Key path is non-deterministic (hash), so we find the file ending in _sk
        const keyDir = path.join(credPath, 'keystore');
        const keyFiles = fs.readdirSync(keyDir);
        const keyPath = path.join(keyDir, keyFiles[0]);

        const certificate = fs.readFileSync(certPath).toString();
        const privateKey = fs.readFileSync(keyPath).toString();

        const identity = {
            credentials: {
                certificate,
                privateKey,
            },
            mspId: 'Org1MSP',
            type: 'X.509',
        };

        await wallet.put('appUser', identity);
        console.log('Successfully imported "appUser" identity into the wallet');

    } catch (error) {
        console.error(`Error adding to wallet: ${error}`);
        process.exit(1);
    }
}

main();
