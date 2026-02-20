# Utilisation de la version Node 20 basée sur Alpine Linux
FROM node:20-alpine

# --- SÉCURITÉ ---
# Mise à jour des paquets système pour boucher les vulnérabilités critiques (CVE) signalées par Docker Scout
RUN apk update && apk upgrade --no-cache

WORKDIR /app

COPY package.json ./

# Installation propre des dépendances et nettoyage du cache pour alléger l'image
RUN npm install && npm cache clean --force

COPY index.js ./

# Plus besoin de créer le dossier certs ici, le script JS s'en charge.
CMD ["node", "index.js"]