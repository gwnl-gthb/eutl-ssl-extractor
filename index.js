const axios = require('axios');
const xml2js = require('xml2js');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

// --- CONFIGURATION ---
const EU_LOTL_URL = 'https://ec.europa.eu/tools/lotl/eu-lotl.xml';
const OUTPUT_DIR = path.join(__dirname, 'certs');

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const parser = new xml2js.Parser({ 
    explicitArray: false, 
    ignoreAttrs: false,  
    stripPrefix: true 
});

const asArray = (x) => {
    if (!x) return [];
    return Array.isArray(x) ? x : [x];
};

const getStr = (val) => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (typeof val === 'object' && val._) return val._; 
    return String(val);
};

async function downloadAndParse(url) {
    if (url.toLowerCase().endsWith('.pdf') || url.toLowerCase().endsWith('.xtsl')) {
        return null;
    }

    try {
        console.log(`📥 DL: ${url}`);
        const response = await axios.get(url, { 
            timeout: 30000,
            httpsAgent: httpsAgent,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/xml, text/xml, */*'
            }
        });
        return await parser.parseStringPromise(response.data);
    } catch (error) {
        console.error(`❌ Erreur sur ${url} : ${error.message}`);
        return null;
    }
}

function isSslService(serviceInfo) {
    if (!serviceInfo) return false;
    
    const infoStr = JSON.stringify(serviceInfo);
    return infoStr.includes('QCForWSA') || infoStr.includes('ForWebSiteAuthentication');
}

function getCertInfoFromPem(pemString) {
    let info = { cn: 'Unknown_CN', validFrom: 'UnknownDate', validTo: 'UnknownDate' };
    try {
        const x509 = new crypto.X509Certificate(pemString);
        
        const match = x509.subject.match(/CN=([^\n,]+)/);
        if (match && match[1]) {
            info.cn = match[1].trim();
        }

        const formatDate = (dateString) => {
            const d = new Date(dateString);
            const year = d.getUTCFullYear();
            const month = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day = String(d.getUTCDate()).padStart(2, '0');
            return `${year}${month}${day}`;
        };

        if (x509.validFrom) info.validFrom = formatDate(x509.validFrom);
        if (x509.validTo) info.validTo = formatDate(x509.validTo);

    } catch (e) {
        // Silencieux
    }
    return info;
}

async function main() {
    console.log("--- Extraction des AC SSL (QWAC) Européennes ---");

    if (fs.existsSync(OUTPUT_DIR)) {
        console.log("🧹 Nettoyage des anciens certificats...");
        const files = fs.readdirSync(OUTPUT_DIR);
        for (const file of files) {
            if (file.endsWith('.pem')) {
                fs.unlinkSync(path.join(OUTPUT_DIR, file));
            }
        }
    } else {
        fs.mkdirSync(OUTPUT_DIR);
    }

    const lotl = await downloadAndParse(EU_LOTL_URL);
    if (!lotl) {
        console.error("Impossible d'accéder à la liste centrale de l'UE.");
        return;
    }

    let pointers = [];
    try {
        pointers = asArray(lotl.TrustServiceStatusList.SchemeInformation.PointersToOtherTSL.OtherTSLPointer);
    } catch (e) {
        console.error("Erreur structure LOTL");
        return;
    }

    console.log(`🌍 ${pointers.length} pays détectés. Analyse des services SSL...`);

    let stats = { totalServices: 0, sslFound: 0, certsSaved: 0 };
    const processedCerts = new Set();

    for (const pointer of pointers) {
        let countryCode = 'EU';
        const otherInfos = asArray(pointer.AdditionalInformation?.OtherInformation);
        for (const info of otherInfos) {
            if (info.SchemeTerritory) {
                countryCode = getStr(info.SchemeTerritory);
                break; 
            }
        }
        
        const countryUrl = getStr(pointer.TSLLocation);
        const countryTl = await downloadAndParse(countryUrl);
        if (!countryTl) continue;

        const providers = asArray(countryTl.TrustServiceStatusList?.TrustServiceProviderList?.TrustServiceProvider);

        for (const provider of providers) {
            const services = asArray(provider.TSPServices?.TSPService);
            
            for (const service of services) {
                stats.totalServices++;
                const info = service.ServiceInformation;
                
                if (!isSslService(info)) continue;
                stats.sslFound++;

                const identities = asArray(info.ServiceDigitalIdentity?.DigitalId);
                
                for (const id of identities) {
                    const certText = getStr(id.X509Certificate);
                    if (certText) {
                        const rawCert = certText.replace(/\s/g, '');
                        
                        if (!processedCerts.has(rawCert)) {
                            processedCerts.add(rawCert);
                            
                            const pem = `-----BEGIN CERTIFICATE-----\n${rawCert.match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----`;
                            
                            const certInfo = getCertInfoFromPem(pem);
                            const safeCN = certInfo.cn.replace(/[^a-zA-Z0-9.\-]/g, '_').substring(0, 50);
                            
                            let filename = `${countryCode}_${safeCN}_${certInfo.validFrom}_${certInfo.validTo}.pem`;
                            
                            let counter = 1;
                            let finalPath = path.join(OUTPUT_DIR, filename);
                            while(fs.existsSync(finalPath)) {
                                filename = `${countryCode}_${safeCN}_${certInfo.validFrom}_${certInfo.validTo}_${counter}.pem`;
                                finalPath = path.join(OUTPUT_DIR, filename);
                                counter++;
                            }

                            fs.writeFileSync(finalPath, pem);
                            
                            stats.certsSaved++;
                            process.stdout.write('.'); 
                            
                            // Petite astuce visuelle : retour à la ligne tous les 80 points
                            if (stats.certsSaved % 80 === 0) {
                                process.stdout.write('\n');
                            }
                        }
                    }
                }
            }
        }
    }

    // --- NOUVEAUTÉ : RETOUR À LA LIGNE PROPRE ---
    console.log(); // Force un vrai retour à la ligne après les points

    console.log("--- RÉSULTATS FINAUX ---");
    console.log(`Services analysés : ${stats.totalServices}`);
    console.log(`Services SSL détectés : ${stats.sslFound}`);
    console.log(`Certificats Uniques Extraits : ${stats.certsSaved}`);
    console.log(`Dossier cible : ${OUTPUT_DIR}`);
}

main();