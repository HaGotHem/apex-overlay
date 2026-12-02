# ApexOverlay — Suite d'overlays télémétrie open-source pour iRacing

Application desktop Windows (Electron + React + TypeScript + pont télémétrie Python officiel iRacing SDK) **100 % locale, gratuite et sans connexion/compte**, regroupant **39 widgets d'overlay** répartis en 7 catégories, avec support **click-through** au-dessus d'iRacing, **OBS Browser Source** et **mode Simulation Démo**.

## Fonctionnalités (39 overlays)

- **Essentiels** : Standings (multiclasse, SOF, iRating/SR, pits), Relative, Fuel Calculator, Pedals, Inputs Graph (frein/accélérateur/volant/ABS temps réel), Track Map, Wind
- **Chronos** : Timing Tower, Standings Ticker, Battle, Session Clock
- **Stratégie et stands** : Pit Lights & Limiter, Pit Window, Pit Stall Assist, Tyres (températures I/M/O, usure, pressions), Track Conditions
- **Pilotage** : Speed · Gear · RPM, Race Dashboard, Delta, Friction Circle (G-Force), Boost & Battery (ERS/DRS/P2P), Damage, Race Card, Custom Readout
- **Environnement** : Radar 360°, Side Bars, Car Alongside (spotter), Zoom Map, Lap Strip, Flags, Marshal Panel LED, Traffic Warning multiclasse
- **Analyse des tours** : Lap History, Lap Trend, Consistency
- **Autres** : Browser Source, Twitch Chat (lecture IRC anonyme sans OAuth), Stream Counters, Garage Cover (cache-setup automatique sur `IsInGarage`)

## Prérequis & Utilisation

1. **Installer les dépendances** :
   ```bash
   npm install
   ```
2. **Compiler et lancer l'application** :
   ```bash
   npm start
   ```
   *(Ou `npm run dev` en mode développement avec rechargement à chaud.)*
3. **Exporter en installateur Windows (.exe)** :
   ```bash
   npm run package
   ```

## Configuration iRacing

- Dans iRacing → Options → Graphics, activez **Windowed** + **Borderless** (Fenêtré sans bordures) pour que les overlays transparents restent visibles au-dessus du jeu.
- Le pont télémétrie (`bridge/iracing_bridge.py`) lit directement la mémoire partagée publique d'iRacing (`Local\IRSDKMemMapFileName`) avec la bibliothèque standard Python 3 (aucun `pip install` requis).
- Utilisez le sélecteur **iRacing Live / Simulation Démo** en haut de la fenêtre pour positionner et personnaliser vos overlays même quand iRacing est fermé.

## Raccourcis clavier globaux

- **`Ctrl + Shift + L`** : Verrouiller / Déverrouiller tous les overlays (en mode verrouillé, tous les clics passent à travers vers iRacing).
- **`Ctrl + Shift + H`** : Afficher / Masquer tous les overlays.

## OBS Studio (Browser Source)

Chaque widget est servi automatiquement en local sur `http://127.0.0.1:19850/#/overlay/<id>?obs=1` (fond transparent natif). Cliquez sur **URL OBS** dans le panneau de contrôle pour copier le lien direct du widget sélectionné.
