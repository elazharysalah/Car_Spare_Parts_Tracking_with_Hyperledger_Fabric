# Student Lab: Car Spare Parts Tracking with Hyperledger Fabric

## 1. Overview
In this lab, you will build a blockchain application to track the authenticity and ownership of car spare parts.
You will:
1.  Start a local Hyperledger Fabric network using Docker.
2.  Deploy a Smart Contract (Chaincode) written in Go.
3.  Run a Node.js client application to interact with the ledger.

## 2. Prerequisites
Ensure you have the following installed:
-   **Docker** & **Docker Compose**
-   **Node.js** (v14 or higher) & **npm**
-   **Go** (v1.19 or higher) [Optional if using Docker for everything, but recommended]
-   **VS Code** (or any code editor)

## 3. Project Structure
-   `network/`: Configuration for the Blockchain network (Docker, Crypto material).
-   `chaincode/`: The Smart Contract logic (Go).
-   `application/`: The API to invoke the blockchain (Node.js).

## 4. Step 1: Start the Network
1.  Open a terminal in the `network` directory.
    ```bash
    cd network
    ```
2.  Run the startup script. This will generate the keys and start the containers.
    ```bash
    ./start.sh
    ```
3.  Verify that containers are running:
    ```bash
    docker ps
    ```
    You should see `cli`, `peer0.org1.example.com`, and `orderer.example.com`.

## 5. Step 2: Deploy the Smart Contract
1.  Still in the `network` folder, run the deployment script.
    ```bash
    ./deployChaincode.sh
    ```
2.  This script performs the following Fabric lifecycle steps:
    -   **Package**: Bundles the code.
    -   **Install**: Puts the code on the Peer.
    -   **Approve**: Org1 agrees to the definition.
    -   **Commit**: The definition is activated on the channel.

## 6. Step 3: Run the Client Application
1.  Open a new terminal and navigate to the `application` directory.
    ```bash
    cd ../application
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Import the User Identity into the wallet. This allows your app to sign transactions.
    ```bash
    node addToWallet.js
    ```
4.  Start the API server:
    ```bash
    node app.js
    ```
    You should see `Server running on port 3000`.

## 7. Step 4: Test the Application
You can use `curl` or Postman to test the API.

### Create a Part
```bash
curl -X POST http://localhost:3000/parts \
     -H "Content-Type: application/json" \
     -d '{"id": "part-123", "name": "Alternator", "manufacturer": "Bosch", "owner": "Factory"}'
```

### Read a Part
```bash
curl http://localhost:3000/parts/part-123
```

### Transfer Ownership
```bash
curl -X PUT http://localhost:3000/parts/part-123/transfer \
     -H "Content-Type: application/json" \
     -d '{"newOwner": "Dealer-A"}'
```


## 9. Student Exercises
To deepen your understanding, complete the following exercises. Each exercise builds upon the lab you just finished.

### Exercise 1: Extend the Asset
**Goal**: Add a `productionDate` attribute to the `SparePart` asset.
**Instructions**:
1.  Open `chaincode/smartcontract.go`.
2.  Modify the `SparePart` struct to include `ProductionDate string`.
3.  Update the `CreatePart` function signature to accept `productionDate`.
4.  Update the `InitLedger` function to include production dates for the sample parts.
5.  **Re-deploy**: You must upgrade the chaincode version (e.g., to 1.1) in `deployChaincode.sh` or teardown and restart the network to verify changes.

### Exercise 2: Implement DeletePart
**Goal**: Allow a part to be removed from the ledger.
**Instructions**:
1.  In `chaincode/smartcontract.go`, add a function `DeletePart(ctx, id)`.
2.  Use the context method `ctx.GetStub().DelState(id)` to remove the key.
3.  Verify the part no longer exists by trying to read it.

### Exercise 3: Implement History Tracking
**Goal**: View the history of changes for a specific part.
**Instructions**:
1.  In `chaincode/smartcontract.go`, add a function `GetPartHistory(ctx, id)`.
2.  Use `ctx.GetStub().GetHistoryForKey(id)`. This returns an iterator.
3.  Loop through the iterator to build a list of modifications (transaction ID, timestamp, isDelete, value).
4.  Return this list to the client.

### Exercise 4: API Endpoint - Delete Part
**Goal**: Expose the delete functionality via the API.
**Instructions**:
1.  In `application/app.js`, add a DELETE route: `app.delete('/parts/:id', ...)`.
2.  Use `contract.submitTransaction('DeletePart', req.params.id)`.
3.  Test using `curl -X DELETE http://localhost:3000/parts/part-123`.

### Exercise 5: API Endpoint - Part History
**Goal**: Expose the history functionality via the API.
**Instructions**:
1.  In `application/app.js`, add a GET route: `app.get('/parts/:id/history', ...)`.
2.  Use `contract.evaluateTransaction('GetPartHistory', req.params.id)`.
3.  Parse and return the JSON history.

### Exercise 6: Logging Middleware
**Goal**: Log every incoming request to the API.
**Instructions**:
1.  In `application/app.js`, insert a middleware function before your routes.
    ```javascript
    app.use((req, res, next) => {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
        next();
    });
    ```
2.  Observe the server logs as you make requests.

### Exercise 7: Transaction Flow Diagram
**Goal**: Visualize how a transaction flows in Hyperledger Fabric.
**Instructions**:
1.  Draw a diagram showing the steps when `CreatePart` is called.
2.  **Include**: Client Application, Fabric SDK, Peer (Endorser), Orderer (Consensus), and Committing Peer.
3.  **Key Steps**: Proposal -> Endorsement -> Submission to Orderer -> Block Creation -> Distribution to Peers -> Validation/Commit.

### Exercise 8: Network Topology Diagram
**Goal**: Visualize your Docker container network.
**Instructions**:
1.  Draw the containers running in your `docker-compose.yaml`.
2.  **Include**: `peer0.org1`, `orderer`, `cli`, and your `node app`.
3.  Show the ports and connections (e.g., App connects to Peer on 7051).

### Exercise 9: QR-Code Generation
**Goal**: Generate a QR code for each part that links to its details.
**Instructions**:
1.  Install the `qrcode` library: `npm install qrcode`.
2.  Update `GET /parts/:id` in `application/app.js`.
3.  Generate a QR Data URL containing the Part ID or the API URL (`http://localhost:3000/parts/:id`).
4.  Return this Data URL in the JSON response (e.g., `qrCode: "data:image/png;base64,..."`).

### Exercise 10: Maintenance Log Feature
**Goal**: Track maintenance events for a part without changing the owner.
**Instructions**:
1.  Update `SparePart` struct to include `MaintenanceLogs []string`.
2.  Create a function `AddMaintenanceLog(ctx, id, message)`.
3.  This function should:
    -   Read the part.
    -   Append the new message to the logs slice.
    -   Put the updated state back.
4.  Add a corresponding API endpoint: `POST /parts/:id/maintenance`.

### Exercise 11: Simple Access Control
**Goal**: Ensure only specific users can create parts.
**Instructions**:
1.  In `CreatePart`, use `ctx.GetClientIdentity()` to get the submitter's info.
2.  Check the MSP ID: `ctx.GetClientIdentity().GetMSPID()`.
3.  If it is not `"Org1MSP"`, return an error.
4.  *(Advanced)*: Check for a specific attribute in the certificate if you were issuing custom certs.
