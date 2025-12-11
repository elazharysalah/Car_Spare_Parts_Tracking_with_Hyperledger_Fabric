#!/bin/bash
docker-compose down --volumes --remove-orphans
rm -rf crypto-config channel-artifacts
echo "Network stopped and cleaned up."
