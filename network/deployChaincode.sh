#!/bin/bash
set -e

echo "Packaging chaincode..."
MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode package spare-parts.tar.gz --path /opt/gopath/src/github.com/chaincode/ --lang golang --label spare-parts_1.8

echo "Installing chaincode on Peer0..."
MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode install spare-parts.tar.gz

echo "Querying installed chaincode ID..."
CC_PACKAGE_ID=$(MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode queryinstalled | grep spare-parts_1.8 | awk '{print $3}' | sed 's/,//')
echo "Package ID: $CC_PACKAGE_ID"

echo "Approving chaincode for Org1..."
MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode approveformyorg -o orderer.example.com:7050 --ordererTLSHostnameOverride orderer.example.com --channelID mychannel --name spare-parts --version 1.8 --package-id $CC_PACKAGE_ID --sequence 9 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem

echo "Checking commit readiness..."
MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode checkcommitreadiness --channelID mychannel --name spare-parts --version 1.8 --sequence 9 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem --output json

echo "Committing chaincode definition..."
MSYS_NO_PATHCONV=1 docker exec cli peer lifecycle chaincode commit -o orderer.example.com:7050 --ordererTLSHostnameOverride orderer.example.com --channelID mychannel --name spare-parts --version 1.8 --sequence 9 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt

echo "Chaincode deployed successfully!"
