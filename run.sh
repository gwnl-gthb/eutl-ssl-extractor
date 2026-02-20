#!/bin/bash

echo "🧹 Nettoyage du cache de build..."
docker builder prune -f

echo "🏗️ Construction de l'image Docker..."
docker build -t eutl-ssl-extractor .

echo "🗑️ Suppression des anciennes images orphelines..."
docker image prune -f

echo "🚀 Lancement de l'extraction..."
mkdir -p mes-certificats-ssl
docker run --rm -v $(pwd)/mes-certificats-ssl:/app/certs eutl-ssl-extractor

echo "✅ Terminé."