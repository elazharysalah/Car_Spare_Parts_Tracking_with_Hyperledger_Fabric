#!/bin/bash
set -e

# Remove previous artifacts
rm -rf crypto-config channel-artifacts
mkdir channel-artifacts

# Generate Crypto Material
echo "Generating crypto material..."
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/data hyperledger/fabric-tools:2.4 cryptogen generate --config=/data/crypto-config.yaml --output=/data/crypto-config

# Generate Genesis Block
echo "Generating genesis block..."
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/data hyperledger/fabric-tools:2.4 configtxgen -profile TwoOrgsOrdererGenesis -channelID system-channel -outputBlock /data/channel-artifacts/genesis.block -configPath /data

# Generate Channel Transaction
echo "Generating channel transaction..."
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/data hyperledger/fabric-tools:2.4 configtxgen -profile TwoOrgsChannel -outputCreateChannelTx /data/channel-artifacts/channel.tx -channelID mychannel -configPath /data

# Generate Anchor Peer Transaction (Optional but good practice)
echo "Generating anchor peer transaction..."
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/data hyperledger/fabric-tools:2.4 configtxgen -profile TwoOrgsChannel -outputAnchorPeersUpdate /data/channel-artifacts/Org1MSPanchors.tx -channelID mychannel -asOrg Org1MSP -configPath /data

# Start Network
echo "Starting network..."
docker-compose up -d

echo "Waiting for network to stabilize..."
sleep 5

echo "Creating channel..."
MSYS_NO_PATHCONV=1 docker exec cli peer channel create -o orderer.example.com:7050 -c mychannel -f ./channel-artifacts/channel.tx --outputBlock ./channel-artifacts/mychannel.block --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

echo "Joining peer to channel..."
MSYS_NO_PATHCONV=1 docker exec cli peer channel join -b ./channel-artifacts/mychannel.block

echo "Updating anchor peer..."
MSYS_NO_PATHCONV=1 docker exec cli peer channel update -o orderer.example.com:7050 -c mychannel -f ./channel-artifacts/Org1MSPanchors.tx --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

echo "Network is up and running!"
