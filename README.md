# EU Trusted List SSL Extractor 🇪🇺🔐

Ce projet permet de télécharger, parser et extraire automatiquement les certificats racines SSL/TLS qualifiés (QWACs) depuis la **Trusted List de l'Union Européenne (LOTL)**.

Contrairement aux outils classiques, ce script navigue de manière récursive dans les listes de chaque pays membre et filtre strictement les autorités de certification web, en ignorant les certificats de signature de documents ou d'horodatage.

## 🚀 Fonctionnalités

- **Récursion automatique :** Télécharge la LOTL centrale, trouve les pointeurs nationaux, et télécharge les listes de chaque pays.
- **Filtre Strict (ETSI) :** Isole uniquement les services QWAC via les attributs `QCForWSA` et `ForWebSiteAuthentication`.
- **Nommage intelligent :** Génère des fichiers `.pem` clairs au format `<CODE_PAYS>_<COMMON_NAME>_<VALID_FROM>_<VALID_TO>.pem`.
- **100% Conteneurisé :** Zéro dépendance locale requise grâce à Docker.

## 🛠️ Prérequis

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installé et lancé.
- Un terminal (bash/zsh).

## 💻 Utilisation

Un script automatisé `run.sh` est fourni pour gérer la construction de l'image, l'exécution et le nettoyage du cache Docker.

1. Clonez ce dépôt (remplacez par votre URL) :

```bash
git clone [https://github.com/VOTRE_PSEUDO/eu-ssl-extractor.git](https://github.com/VOTRE_PSEUDO/eu-ssl-extractor.git)
cd eu-ssl-extractor
```

2. Rendez le script exécutable (à faire une seule fois) :

```bash
chmod +x run.sh
```

3. Lancez l'extraction :

```bash
./run.sh
```

Les certificats seront générés dans un dossier local nommé `mes-certificats-ssl/` situé à la racine du projet. L'image Docker sera détruite automatiquement à la fin du processus pour préserver votre espace disque.

## 📁 Format de sortie

Les certificats extraits sont au standard PEM et prêts à être importés dans les magasins de certificats (Windows, macOS, Firefox, Nginx...). Exemple de sortie :
`FR_Certinomis_Autorite_Racine_20180115_20380115.pem`

## 📝 Licence

Ce projet est sous licence MIT. Voir le fichier `LICENSE` pour plus de détails.
