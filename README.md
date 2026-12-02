# ApexOverlay — Suite d'overlays télémétrie open-source pour iRacing

Application desktop Windows (Electron + React + TypeScript + pont télémétrie Python officiel iRacing SDK) **100 % locale, gratuite et sans aucun compte/connexion**, regroupant **46 widgets d'overlay personnalisables** répartis en 8 catégories, **6 thèmes visuels globaux**, une suite complète **Spotter & Crew Chief (avec voix locale FR/EN)**, la **détection de talonnage (Bottoming)** avec vitesse seuil, le support **click-through** au-dessus d'iRacing, **OBS Browser Source** et un **mode Simulation Démo**.

![ApexOverlay Control Panel](docs/control-panel.png)

---

## Points forts

- **46 widgets d'overlay** couvrant classement multiclasse avec séparateurs de classe, stratégie, pilotage, talonnage (bottoming), environnement, analyse des tours, stream et Spotter / Crew Chief.
- **6 thèmes visuels globaux** appliqués instantanément à tous les widgets + réglages globaux (couleur d'accent, rayon des coins, taille de police, en-têtes, flou glassmorphism).
- **Customisation complète par widget** : opacité, échelle, taille de police locale, couleur d'accent propre, en-tête (hériter / afficher / masquer), rayon des coins, mode compact, affichage hors piste, position/dimensions et options métier dédiées par widget.
- **Suite Spotter & Crew Chief** : radar 360° angles morts, radio ingénieur temps réel, consignes tactiques (`PUSH`, `LIFT & COAST`, `BOX THIS LAP`, `DEFEND`), arcs de proximité, surveillance incidents/pénalités, prédiction de sortie des stands et **synthèse vocale locale Windows TTS (FR / EN)**.
- **0 % connexion / 100 % local** : lit directement la mémoire partagée officielle iRacing (`Local\IRSDKMemMapFileName`) sans aucun identifiant ni serveur distant.
- **Studio Télémétrie 3D & Aide au Setup** : page post-course / entraînement intégrée avec graphiques 3D interactifs, courbes synchronisées sous/sur-virage + pédales/volant/hauteurs de caisse et assistant de réglage iRacing priorisé (`P1` à `P5`).
- **OBS Browser Source natif** : chaque widget est exposé en local sur `http://127.0.0.1:19850/#/overlay/<id>?obs=1` avec fond transparent.

---

## Studio Télémétrie 3D & Aide au Setup

![Studio Télémétrie 3D & Setup](docs/telemetry-studio-3d.png)

Accessible depuis le sélecteur en haut de l'application (**Overlays** / **Télémétrie 3D & Setup**), ce studio enregistre automatiquement vos tours iRacing en local (JSON dans `userData/telemetry-sessions`) et inclut une session **Démo Spa GT3 (3 tours)** :

- **4 vues 3D interactives (orbite souris + zoom + clic pour naviguer)** :
  - **Circuit 3D** : tracé en élévation 3D coloré par sous-virage (`+°`) / sur-virage (`-°`), inputs pédales ou talonnage.
  - **Aéro & Bottoming 3D** : nappe vitesse × charge latérale/freinage × hauteur de caisse avec plan de seuil de talonnage réglable (mm).
  - **G-G-V 3D** : enveloppe de friction `LatG × LongG × Vitesse` colorée selon l'équilibre sous-virage / sur-virage.
  - **Châssis & Pneus 3D** : visualisation instantanée des 4 pneus, angles de braquage et compressions/débattements de suspension.
- **Tracés 2D synchronisés** : angle de sous/sur-virage vs angle volant, pédales gaz/frein (avec déclenchements ABS/TC), vitesse & rapport (avec comparaison au meilleur tour), et hauteurs de caisse AV/AR avec zones de talonnage.
- **Assistant Ingénieur Setup iRacing (ordre P1 → P5)** : matrice Entrée / Mi-virage / Sortie × Basse / Moyenne / Haute vitesse, vitesse seuil d'apparition du talonnage, tableau cliquable virage par virage, températures I/M/O + histogrammes amortisseurs basse/haute vitesse, et recommandations priorisées (Rake & Bump Rubber Gap, ARB, Diff Preload, Ressorts, Amortisseurs / Carrossage).

---

## Thèmes globaux (6 préréglages)

| Motorsport Dark | F1 Broadcast TV | GT3 Carbon |
| :---: | :---: | :---: |
| ![Motorsport Dark](docs/themes/motorsport-dark.png) | ![F1 Broadcast TV](docs/themes/f1-broadcast.png) | ![GT3 Carbon](docs/themes/gt3-cockpit.png) |

| Neon Telemetry | Ultra-Minimal HUD | Clair / Haute Lisibilité |
| :---: | :---: | :---: |
| ![Neon Telemetry](docs/themes/cyber-neon.png) | ![Ultra-Minimal HUD](docs/themes/minimal-transparent.png) | ![Clair Haute Lisibilité](docs/themes/high-contrast-day.png) |

---

## Galerie complète des 46 widgets

### 1. Essentiels (7)

| Standings | Relative | Fuel Calculator |
| :---: | :---: | :---: |
| ![Standings](docs/widgets/standings.png) | ![Relative](docs/widgets/relative.png) | ![Fuel Calculator](docs/widgets/fuel-calculator.png) |

| Pedals | Inputs Graph | Track Map | Wind |
| :---: | :---: | :---: | :---: |
| ![Pedals](docs/widgets/pedals.png) | ![Inputs Graph](docs/widgets/inputs-graph.png) | ![Track Map](docs/widgets/track-map.png) | ![Wind](docs/widgets/wind.png) |

### 2. Spotter & Crew Chief (6)

| Spotter 360° HUD | Crew Chief Radio | Race Engineer Brief |
| :---: | :---: | :---: |
| ![Spotter 360 HUD](docs/widgets/spotter-hud.png) | ![Crew Chief Radio](docs/widgets/crew-chief-radio.png) | ![Race Engineer Brief](docs/widgets/race-engineer-brief.png) |

| Spotter Arcs | Incidents & Pénalités | Pit Strategy Board |
| :---: | :---: | :---: |
| ![Spotter Arcs](docs/widgets/spotter-proximity-arcs.png) | ![Incidents et Pénalités](docs/widgets/incident-penalty-watch.png) | ![Pit Strategy Board](docs/widgets/pit-strategy-board.png) |

### 3. Chronos (4)

| Timing Tower | Battle | Session Clock |
| :---: | :---: | :---: |
| ![Timing Tower](docs/widgets/timing-tower.png) | ![Battle](docs/widgets/battle.png) | ![Session Clock](docs/widgets/session-clock.png) |

**Standings Ticker :**
![Standings Ticker](docs/widgets/standings-ticker.png)

### 4. Stratégie et stands (5)

| Pit Lights | Pit Window | Pit Stall Assist |
| :---: | :---: | :---: |
| ![Pit Lights](docs/widgets/pit-lights.png) | ![Pit Window](docs/widgets/pit-window.png) | ![Pit Stall Assist](docs/widgets/pit-stall-assist.png) |

| Tyres | Track Conditions |
| :---: | :---: |
| ![Tyres](docs/widgets/tyres.png) | ![Track Conditions](docs/widgets/track-conditions.png) |

### 5. Pilotage (9)

| Speed · Gear · RPM | Race Dashboard | Delta | Friction Circle |
| :---: | :---: | :---: | :---: |
| ![Speed Gear RPM](docs/widgets/speed-gear-rpm.png) | ![Race Dashboard](docs/widgets/race-dashboard.png) | ![Delta](docs/widgets/delta.png) | ![Friction Circle](docs/widgets/friction-circle.png) |

| Boost & Battery | Damage | Race Card | Custom Readout |
| :---: | :---: | :---: | :---: |
| ![Boost Battery](docs/widgets/boost-battery.png) | ![Damage](docs/widgets/damage.png) | ![Race Card](docs/widgets/race-card.png) | ![Custom Readout](docs/widgets/custom-readout.png) |

| Bottoming / Talonnage |
| :---: |
| ![Bottoming / Talonnage](docs/widgets/bottoming-detector.png) |

### 6. Environnement (8)

| Radar | Side Bars | Car Alongside | Zoom Map |
| :---: | :---: | :---: | :---: |
| ![Radar](docs/widgets/radar.png) | ![Side Bars](docs/widgets/side-bars.png) | ![Car Alongside](docs/widgets/car-alongside.png) | ![Zoom Map](docs/widgets/zoom-map.png) |

| Flags | Marshal Panel | Traffic Warning |
| :---: | :---: | :---: |
| ![Flags](docs/widgets/flags.png) | ![Marshal Panel](docs/widgets/marshal-panel.png) | ![Traffic Warning](docs/widgets/traffic-warning.png) |

**Lap Strip :**
![Lap Strip](docs/widgets/lap-strip.png)

### 7. Analyse des tours (3)

| Lap History | Lap Trend | Consistency |
| :---: | :---: | :---: |
| ![Lap History](docs/widgets/lap-history.png) | ![Lap Trend](docs/widgets/lap-trend.png) | ![Consistency](docs/widgets/consistency.png) |

### 8. Autres & Stream (4)

| Browser Source | Twitch Chat | Stream Counters | Garage Cover |
| :---: | :---: | :---: | :---: |
| ![Browser Source](docs/widgets/browser-source.png) | ![Twitch Chat](docs/widgets/twitch-chat.png) | ![Stream Counters](docs/widgets/stream-counters.png) | ![Garage Cover](docs/widgets/garage-cover.png) |

---

## Installation & Lancement

1. **Cloner et installer les dépendances** :
   ```bash
   git clone https://github.com/HaGotHem/apex-overlay.git
   cd apex-overlay
   npm install
   ```
2. **Compiler et lancer l'application** :
   ```bash
   npm start
   ```
   *(Ou `npm run dev` en mode développement avec rechargement à chaud.)*
3. **Exporter en installateur Windows (`.exe`)** :
   ```bash
   npm run package
   ```
4. **Regénérer toutes les captures PNG (`docs/`)** :
   ```bash
   npm run capture:widgets
   ```

## Configuration iRacing

- Dans iRacing → **Options → Graphics**, activez **Windowed** + **Borderless** (Fenêtré sans bordures) afin que les fenêtres transparentes s'affichent par-dessus le jeu.
- Le pont télémétrie ([`bridge/iracing_bridge.py`](bridge/iracing_bridge.py)) lit la mémoire partagée publique d'iRacing (`Local\IRSDKMemMapFileName`) avec Python 3 standard (aucun `pip install` requis).
- Utilisez le sélecteur **iRacing Live / Démo** en haut de l'application pour configurer vos overlays hors session.

## Raccourcis clavier globaux

- **`Ctrl + Shift + L`** : Verrouiller / Déverrouiller tous les overlays (en mode verrouillé, tous les clics passent à travers vers iRacing).
- **`Ctrl + Shift + H`** : Afficher / Masquer tous les overlays.

## OBS Studio (Browser Source)

Chaque widget est accessible en local à l'adresse :
`http://127.0.0.1:19850/#/overlay/<id>?obs=1`
Cliquez sur **URL OBS** dans le panneau de contrôle pour copier directement le lien du widget sélectionné.
