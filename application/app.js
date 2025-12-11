const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = 3000;
const CHANNEL_NAME = 'mychannel';
const CHAINCODE_NAME = 'spare-parts';
const MSP_ID = 'Org1MSP';
const USER_ID = 'appUser'; // We assume this user is already registered in the wallet

async function connectToNetwork() {
    const ccpPath = path.resolve(__dirname, '..', 'network', 'connection-org1.json');
    let ccp = JSON.parse(fs.readFileSync(ccpPath, 'utf8'));

    const walletPath = path.join(process.cwd(), 'wallet');
    const wallet = await Wallets.newFileSystemWallet(walletPath);
    console.log(`Wallet path: ${walletPath}`);

    const identity = await wallet.get(USER_ID);
    if (!identity) {
        throw new Error(`An identity for the user "${USER_ID}" does not exist in the wallet`);
    }

    const gateway = new Gateway();
    await gateway.connect(ccp, {
        wallet,
        identity: USER_ID,
        discovery: { enabled: true, asLocalhost: true }
    });

    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    return { gateway, contract };
}

// Routes

// Root route - API info
app.get('/', (req, res) => {
    res.json({
        message: 'Spare Parts Blockchain API',
        endpoints: {
            'POST /parts': 'Create a new part (body: {id, name, manufacturer, owner})',
            'GET /parts/:id': 'Get part details by ID',
            'PUT /parts/:id/transfer': 'Transfer part ownership (body: {newOwner})',
            'DELETE /parts/:id': 'Delete a part by ID'
        }
    });
});

// Create a new part
app.post('/parts', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const { id, name, manufacturer, owner } = req.body;

        await contract.submitTransaction('CreatePart', id, name, manufacturer, owner);
        console.log(`Transaction has been submitted: CreatePart ${id}`);

        await gateway.disconnect();
        res.json({ success: true, message: `Part ${id} created successfully` });
    } catch (error) {
        console.error(`Failed to submit transaction: ${error}`);
        res.status(500).json({ error: error.message });
    }
});

// Get a part details
app.get('/parts/:id', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const result = await contract.evaluateTransaction('ReadPart', req.params.id);

        await gateway.disconnect();
        res.json(JSON.parse(result.toString()));
    } catch (error) {
        console.error(`Failed to evaluate transaction: ${error}`);
        res.status(500).json({ error: error.message });
    }
});

// Transfer ownership
app.put('/parts/:id/transfer', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const { newOwner } = req.body;

        await contract.submitTransaction('TransferPart', req.params.id, newOwner);
        console.log(`Transaction has been submitted: TransferPart ${req.params.id} to ${newOwner}`);

        await gateway.disconnect();
        res.json({ success: true, message: `Part ${req.params.id} transferred to ${newOwner}` });
    } catch (error) {
        console.error(`Failed to submit transaction: ${error}`);
        res.status(500).json({ error: error.message });
    }
});

// Delete a part
app.delete('/parts/:id', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();

        await contract.submitTransaction('DeletePart', req.params.id);
        console.log(`Transaction has been submitted: DeletePart ${req.params.id}`);

        await gateway.disconnect();
        res.json({ success: true, message: `Part ${req.params.id} deleted successfully` });
    } catch (error) {
        console.error(`Failed to submit transaction: ${error}`);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
