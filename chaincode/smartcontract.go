package main

import (
	"encoding/json"
	"fmt"
	"log"
	"time"

	"github.com/hyperledger/fabric-contract-api-go/contractapi"
)

// SmartContract provides functions for managing a SparePart
type SmartContract struct {
	contractapi.Contract
}

// SparePart describes basic details of what makes up a spare part
type SparePart struct {
	ID              string   `json:"ID"`
	Name            string   `json:"name"`
	Manufacturer    string   `json:"manufacturer"`
	Owner           string   `json:"owner"`
	IsGenuine       bool     `json:"isGenuine"`
	ProductionDate  string   `json:"productionDate"`
	MaintenanceLogs []string `json:"maintenanceLogs"`
}

// HistoryRecord represents a single history entry for a part
type HistoryRecord struct {
	TxId      string     `json:"txId"`
	Timestamp string     `json:"timestamp"`
	IsDelete  bool       `json:"isDelete"`
	Value     *SparePart `json:"value,omitempty"`
}

// InitLedger adds a base set of parts to the ledger
func (s *SmartContract) InitLedger(ctx contractapi.TransactionContextInterface) error {
	parts := []SparePart{
		{ID: "part1", Name: "Brake Pad", Manufacturer: "Brembo", Owner: "Factory", IsGenuine: true, ProductionDate: "2024-01-15", MaintenanceLogs: []string{}},
		{ID: "part2", Name: "Oil Filter", Manufacturer: "Bosch", Owner: "Factory", IsGenuine: true, ProductionDate: "2024-02-20", MaintenanceLogs: []string{}},
	}

	for _, part := range parts {
		partJSON, err := json.Marshal(part)
		if err != nil {
			return err
		}

		err = ctx.GetStub().PutState(part.ID, partJSON)
		if err != nil {
			return fmt.Errorf("failed to put to world state. %v", err)
		}
	}

	return nil
}

// CreatePart adds a new part to the world state with given details
// Only users from Org1MSP are allowed to create parts
func (s *SmartContract) CreatePart(ctx contractapi.TransactionContextInterface, id string, name string, manufacturer string, owner string, productionDate string) error {
	// Access control: Check if the caller is from Org1MSP
	mspID, err := ctx.GetClientIdentity().GetMSPID()
	if err != nil {
		return fmt.Errorf("failed to get client identity: %v", err)
	}
	if mspID != "Org1MSP" {
		return fmt.Errorf("access denied: only Org1MSP members can create parts (caller MSP: %s)", mspID)
	}

	exists, err := s.PartExists(ctx, id)
	if err != nil {
		return err
	}
	if exists {
		return fmt.Errorf("the part %s already exists", id)
	}

	part := SparePart{
		ID:              id,
		Name:            name,
		Manufacturer:    manufacturer,
		Owner:           owner,
		IsGenuine:       true, // By default created parts in this lab are genuine
		ProductionDate:  productionDate,
		MaintenanceLogs: []string{},
	}
	partJSON, err := json.Marshal(part)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, partJSON)
}

// ReadPart returns the part stored in the world state with given id
func (s *SmartContract) ReadPart(ctx contractapi.TransactionContextInterface, id string) (*SparePart, error) {
	partJSON, err := ctx.GetStub().GetState(id)
	if err != nil {
		return nil, fmt.Errorf("failed to read from world state: %v", err)
	}
	if partJSON == nil {
		return nil, fmt.Errorf("the part %s does not exist", id)
	}

	var part SparePart
	err = json.Unmarshal(partJSON, &part)
	if err != nil {
		return nil, err
	}

	// Ensure MaintenanceLogs is never nil (for backwards compatibility)
	if part.MaintenanceLogs == nil {
		part.MaintenanceLogs = []string{}
	}

	return &part, nil
}

// TransferPart updates the owner field of part with given id in world state
func (s *SmartContract) TransferPart(ctx contractapi.TransactionContextInterface, id string, newOwner string) error {
	part, err := s.ReadPart(ctx, id)
	if err != nil {
		return err
	}

	part.Owner = newOwner
	partJSON, err := json.Marshal(part)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, partJSON)
}

// PartExists returns true when part with given ID exists in world state
func (s *SmartContract) PartExists(ctx contractapi.TransactionContextInterface, id string) (bool, error) {
	partJSON, err := ctx.GetStub().GetState(id)
	if err != nil {
		return false, fmt.Errorf("failed to read from world state: %v", err)
	}

	return partJSON != nil, nil
}

// GetCallerIdentity returns the caller's MSP ID (useful for testing access control)
func (s *SmartContract) GetCallerIdentity(ctx contractapi.TransactionContextInterface) (string, error) {
	mspID, err := ctx.GetClientIdentity().GetMSPID()
	if err != nil {
		return "", fmt.Errorf("failed to get MSP ID: %v", err)
	}
	return mspID, nil
}

// DeletePart removes a part from the world state
func (s *SmartContract) DeletePart(ctx contractapi.TransactionContextInterface, id string) error {
	exists, err := s.PartExists(ctx, id)
	if err != nil {
		return err
	}
	if !exists {
		return fmt.Errorf("the part %s does not exist", id)
	}

	return ctx.GetStub().DelState(id)
}

// AddMaintenanceLog adds a maintenance log entry to a part without changing ownership
func (s *SmartContract) AddMaintenanceLog(ctx contractapi.TransactionContextInterface, id string, message string) error {
	part, err := s.ReadPart(ctx, id)
	if err != nil {
		return err
	}

	// Create timestamped log entry
	timestamp := time.Now().Format(time.RFC3339)
	logEntry := fmt.Sprintf("[%s] %s", timestamp, message)

	// Append to maintenance logs
	part.MaintenanceLogs = append(part.MaintenanceLogs, logEntry)

	partJSON, err := json.Marshal(part)
	if err != nil {
		return err
	}

	return ctx.GetStub().PutState(id, partJSON)
}

// GetPartHistory returns the history of changes for a specific part
func (s *SmartContract) GetPartHistory(ctx contractapi.TransactionContextInterface, id string) (string, error) {
	resultsIterator, err := ctx.GetStub().GetHistoryForKey(id)
	if err != nil {
		return "", fmt.Errorf("failed to get history for part %s: %v", id, err)
	}
	defer resultsIterator.Close()

	var history []HistoryRecord

	for resultsIterator.HasNext() {
		response, err := resultsIterator.Next()
		if err != nil {
			return "", fmt.Errorf("failed to iterate history: %v", err)
		}

		var record HistoryRecord
		record.TxId = response.TxId
		record.Timestamp = time.Unix(response.Timestamp.Seconds, int64(response.Timestamp.Nanos)).Format(time.RFC3339)
		record.IsDelete = response.IsDelete

		if !response.IsDelete {
			var part SparePart
			err = json.Unmarshal(response.Value, &part)
			if err != nil {
				return "", fmt.Errorf("failed to unmarshal history value: %v", err)
			}
			record.Value = &part
		}

		history = append(history, record)
	}

	historyJSON, err := json.Marshal(history)
	if err != nil {
		return "", fmt.Errorf("failed to marshal history: %v", err)
	}

	return string(historyJSON), nil
}

func main() {
	chaincode, err := contractapi.NewChaincode(&SmartContract{})
	if err != nil {
		log.Panicf("Error creating spare parts chaincode: %v", err)
	}

	if err := chaincode.Start(); err != nil {
		log.Panicf("Error starting spare parts chaincode: %v", err)
	}
}
