// Maakt source.json: een "bron" voor SideStore. Wie die bron toevoegt, ziet Licht in SideStore
// met een Installeer-knop, krijgt nieuwe versies vanzelf als update en SideStore vernieuwt hem elke week.
// Gebruik (door GitHub na het bouwen): node scripts/source.js <versie> <grootte-in-bytes> <eigenaar/repo>
const fs = require('fs'), path = require('path');
const [version, size, repo] = process.argv.slice(2);
const raw = `https://raw.githubusercontent.com/${repo}/main`;
const source = {
  name: 'Licht',
  identifier: `io.github.${repo.split('/')[0].toLowerCase()}.licht`,
  subtitle: 'Je LED-panelen aansturen',
  iconURL: `${raw}/resources/icon-1024.png`,
  apps: [{
    name: 'Licht',
    bundleIdentifier: 'nl.licht.lamp',
    developerName: repo.split('/')[0],
    subtitle: 'Kleuren, effecten en lichtshows op muziek',
    localizedDescription: 'Bestuur je LED-driehoeken: kleuren, alle lampeffecten, eigen modi en een lichtshow op de beat van je muziek.',
    iconURL: `${raw}/resources/icon-1024.png`,
    tintColor: '35E0C8',
    versions: [{
      version,
      date: new Date().toISOString(),
      size: Number(size),
      downloadURL: `https://github.com/${repo}/releases/download/v${version}/Licht.ipa`,
      minOSVersion: '14.0',
    }],
  }],
};
fs.writeFileSync(path.join(__dirname, '..', 'source.json'), JSON.stringify(source, null, 2));
console.log('SideStore-bron:', version);
