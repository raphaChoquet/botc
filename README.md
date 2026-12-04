# Ma PWA — Blood on the Clocktower

Aide de jeu **Storyteller** pour **Blood on the Clocktower**, scénario **Trouble Brewing**.
Application **PWA** en **Angular 18 + TypeScript** : installable sur Android via Chrome
(« Ajouter à l'écran d'accueil »), fonctionne hors-ligne grâce au service worker Angular.

## Fonctionnalités

- **Parties sauvegardées** automatiquement sur l'appareil (localStorage) : créer, dupliquer, supprimer
- **Préparation en 3 étapes** : ajouter les joueurs → sélectionner les rôles
  (composition officielle TB calculée selon le nombre de joueurs) → définir les 3 bluffs du Démon
- **Lancement de partie** : position à table, rôle pioché par joueur, marqueurs Ivre / Fausse piste (Voyante)
- **Nuit pas-à-pas** : le scénario de nuit se dépile avec les instructions Storyteller
  dans l'ordre officiel, bouton « Action réalisée → Suivant » (le Ravenkeeper n'apparaît que s'il meurt cette nuit)
- **Phase de jour** : minuteur 5 ou 10 min (10 conseillé le 1er jour)
- **Phase de vote** : sélection du joueur exécuté (ou aucun), puis nuit suivante
- **Grimoire** dépliable à tout moment : vivants/morts, ivre, fausse piste, empoisonné, morts/résurrections manuelles
- **Fin de partie** : victoire du Bien ou du Mal, journal de la partie

## Structure du projet

```
ma-pwa/
├── angular.json              # Configuration du build Angular
├── ngsw-config.json          # Configuration du service worker (PWA)
├── package.json              # Dépendances npm
├── tsconfig.json
├── public/
│   ├── manifest.webmanifest  # Manifeste PWA (nom, icônes, couleurs)
│   ├── icon.svg              # Icône de l'appli
│   └── icon-maskable.svg     # Icône adaptative Android
└── src/
    ├── index.html
    ├── main.ts               # Point d'entrée (service worker activé ici)
    ├── styles.css
    └── app/
        ├── app.component.ts  # Composant principal
        ├── app.component.html
        └── app.component.css
```

## Prérequis

- **Node.js 18 ou 20+** : https://nodejs.org
- Un terminal (PowerShell ou Invite de commandes)

## Démarrage

```powershell
cd C:\Users\alkid\src\ma-pwa
npm install        # installe les dépendances (première fois seulement)
npm start          # lance le serveur de développement
```

Ouvre ensuite http://localhost:4200 dans ton navigateur.

## Générer la version installable (PWA)

Le service worker n'est actif qu'en build production :

```powershell
npm run build
npx http-server -p 8080 -c-1 dist/ma-pwa/browser
```

Puis dans Chrome (sur PC ou Android, même réseau Wi-Fi) :
ouvre `http://<ton-ip>:8080`, menu ⋮ → **Ajouter à l'écran d'accueil**.

> Astuce : sur Android, teste avec Chrome en mode desktop ou déploie sur un
> hébergeur gratuit (Netlify, Vercel, GitHub Pages) pour un vrai HTTPS,
> requis pour l'installation de la PWA.

## Initialiser Git

```powershell
cd C:\Users\alkid\src\ma-pwa
git init
git add .
git commit -m "Premier commit : PWA Angular de départ"
```

## Personnaliser

- **Nom et couleurs** : `public/manifest.webmanifest`
- **Icônes** : remplace `public/icon.svg` (et ajoute des PNG 192/512 px si tu veux une meilleure compatibilité)
- **Contenu** : `src/app/app.component.html` et `.ts`
