// Script pour générer un SESSION_SECRET sécurisé
// Utilisez ce script pour générer une clé aléatoire forte

const crypto = require('crypto');

console.log('\n🔐 GÉNÉRATEUR DE SESSION_SECRET SÉCURISÉ\n');
console.log('='  .repeat(60));

// Génération de 3 clés différentes au cas où
for (let i = 1; i <= 3; i++) {
    const secret = crypto.randomBytes(32).toString('hex');
    console.log(`\n${i}. ${secret}`);
}

console.log('\n' + '='.repeat(60));
console.log('\n✅ Copiez l\'une de ces clés pour votre SESSION_SECRET');
console.log('💡 Chaque clé fait 64 caractères (32 bytes en hexadécimal)');
console.log('🔒 Ces clés sont cryptographiquement sécurisées\n');
console.log('📝 Utilisez cette clé dans Vercel :');
console.log('   Environment Variables > SESSION_SECRET > [coller la clé]\n');
