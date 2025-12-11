const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Serve static files (dashboard UI)
app.use(express.static(path.join(__dirname, 'public')));

// Logging middleware - logs every incoming request
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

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

// API info route
app.get('/api', (req, res) => {
    res.json({
        message: 'Spare Parts Blockchain API',
        endpoints: {
            'GET /': 'Dashboard UI',
            'GET /api/whoami': 'Get current user MSP ID',
            'POST /parts': 'Create a new part (body: {id, name, manufacturer, owner})',
            'GET /parts/:id': 'Get part details by ID (includes QR code)',
            'GET /parts/:id/history': 'Get history of changes for a part',
            'PUT /parts/:id/transfer': 'Transfer part ownership (body: {newOwner})',
            'POST /parts/:id/maintenance': 'Add maintenance log (body: {message})',
            'DELETE /parts/:id': 'Delete a part by ID'
        }
    });
});

// Get current user's MSP ID (for testing access control)
app.get('/api/whoami', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const result = await contract.evaluateTransaction('GetCallerIdentity');

        await gateway.disconnect();
        res.json({ mspId: result.toString(), message: 'This is the MSP ID of the current user' });
    } catch (error) {
        console.error(`Failed to get identity: ${error}`);
        res.status(500).json({ error: error.message });
    }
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

// Get a part details (with QR code)
app.get('/parts/:id', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const result = await contract.evaluateTransaction('ReadPart', req.params.id);

        await gateway.disconnect();
        
        const part = JSON.parse(result.toString());
        
        // Generate QR code with the API URL for this part
        const partUrl = `http://localhost:${PORT}/parts/${req.params.id}`;
        const qrCodeDataUrl = await QRCode.toDataURL(partUrl);
        
        // Add QR code to response
        res.json({
            ...part,
            qrCode: qrCodeDataUrl
        });
    } catch (error) {
        console.error(`Failed to evaluate transaction: ${error}`);
        res.status(500).json({ error: error.message });
    }
});

// Get part history
app.get('/parts/:id/history', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const result = await contract.evaluateTransaction('GetPartHistory', req.params.id);

        await gateway.disconnect();
        // Result is a JSON string, parse it
        const historyString = result.toString();
        res.json(JSON.parse(historyString));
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

// Add maintenance log
app.post('/parts/:id/maintenance', async (req, res) => {
    try {
        const { gateway, contract } = await connectToNetwork();
        const { message } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        await contract.submitTransaction('AddMaintenanceLog', req.params.id, message);
        console.log(`Transaction has been submitted: AddMaintenanceLog ${req.params.id}`);

        await gateway.disconnect();
        res.json({ success: true, message: `Maintenance log added to part ${req.params.id}` });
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
