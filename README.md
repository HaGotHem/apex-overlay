# ApexOverlay — Suite d'overlays télémétrie open-source pour iRacing

Application desktop Windows (Electron + React + TypeScript + pont télémétrie Python officiel iRacing SDK) **100 % locale, gratuite et sans aucun compte/connexion**, regroupant **46 widgets d'overlay personnalisables** répartis en 8 catégories, **13 thèmes visuels globaux (7 styles Pro inspirés de RaceLab Lumina, GO Fast Liquid Glass & P1Doks + 6 classiques)**, une suite complète **Spotter & Crew Chief (avec voix locale FR/EN)**, la **détection de talonnage (Bottoming)** avec vitesse seuil, le support **click-through** au-dessus d'iRacing, **OBS Browser Source** et un **mode Simulation Démo**.

![ApexOverlay Control Panel](docs/control-panel.png)

---

## Points forts

- **46 widgets d'overlay** couvrant classement multiclasse avec séparateurs de classe, stratégie, pilotage, talonnage (bottoming), environnement, analyse des tours, stream et Spotter / Crew Chief.
- **13 thèmes visuels globaux & Studio de Style complet** : 7 styles Pro (*Lumina Broadcast*, *Liquid Glass*, *P1 Cobalt*, *P1 Carbon*, *P1 Ember*, *P1 Teal*, *P1 Neon*) + 6 thèmes classiques, avec choix du matériau/profondeur (`raised-glass`, `bordered`, `flat`, `minimal`), Mix & Match (barres de classe, badges SR/iRating, surbrillance ligne joueur), 5 polices (`Onest`, `Plus Jakarta Sans`, `Inter`, `Archivo`, `JetBrains Mono`), chiffres monospace optionnels, densité, palettes daltonisme (*Deutéranopie / Protanopie / Tritanopie*), mode performance VR/FPS+ et masquage automatique hors piste.
- **Colonnes réordonnables par glisser-déposer** : personnalisez l'ordre et la visibilité des colonnes sur *Standings* et *Relative* (deltas position/iRating, meilleur tour violet, tags `OUT`/stint, etc.).
- **Customisation complète par widget + « Copier à tous »** : thème propre, surface, fond personnalisé, opacité, échelle, taille de police locale, couleur d'accent propre, en-tête et pied de page (hériter / afficher / masquer), rayon des coins, mode compact, affichage hors piste, position/dimensions et options métier dédiées par widget.
- **5 profils de course intégrés + profils personnalisés + Export/Import JSON** : bascule instantanée (`Ctrl+Shift+1..5`) entre *Sprint Race (Lumina)*, *Endurance Multiclasse (P1)*, *Qualif & Télémétrie (GO Fast)*, *Broadcast / Stream OBS* et *Minimal / VR (FPS+)*.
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

## Thèmes globaux (13 préréglages)

### Styles Pro (7)

| Lumina Broadcast (RaceLab) | Liquid Glass (GO Fast) | P1 Cobalt (P1Doks) | P1 Carbon (P1Doks) |
| :---: | :---: | :---: | :---: |
| ![Lumina Broadcast](docs/themes/lumina-broadcast.png) | ![Liquid Glass](docs/themes/liquid-glass.png) | ![P1 Cobalt](docs/themes/p1-engineering.png) | ![P1 Carbon](docs/themes/p1-carbon.png) |

| P1 Ember (P1Doks) | P1 Teal (P1Doks) | P1 Neon (P1Doks) |
| :---: | :---: | :---: |
| ![P1 Ember](docs/themes/p1-ember.png) | ![P1 Teal](docs/themes/p1-teal.png) | ![P1 Neon](docs/themes/p1-neon.png) |

### Styles classiques (6)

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
- **`Ctrl + Shift + 1..5`** : Basculer instantanément entre vos profils de course (Sprint Lumina, Endurance P1, Qualif GO Fast, Stream OBS, Minimal VR).

## OBS Studio (Browser Source)

Chaque widget est accessible en local à l'adresse :
`http://127.0.0.1:19850/#/overlay/<id>?obs=1`
Cliquez sur **URL OBS** dans le panneau de contrôle pour copier directement le lien du widget sélectionné.

## Releases automatiques (GitHub Actions)

Le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) compile automatiquement l'application sur `windows-latest` (`ApexOverlay-Setup-<version>-x64.exe` et `ApexOverlay-Portable-<version>-x64.exe` + `SHA256SUMS.txt`) :

- **Sur chaque push / PR vers `main`** : vérification TypeScript, build complet et génération des `.exe` téléchargeables dans les artefacts de l'onglet **Actions**.
- **Créer et publier une GitHub Release** :
  - Option A — via un tag Git :
    ```bash
    git tag v1.0.0
    git push origin v1.0.0
    ```
  - Option B — manuellement depuis GitHub dans l'onglet **Actions → Build & Release (Windows) → Run workflow**.
