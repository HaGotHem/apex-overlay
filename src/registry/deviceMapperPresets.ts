import type {
  DashPageId,
  DashRotaryTarget,
  DeviceMapperConfig,
  MapperOutputAction,
  WheelControlSlot,
  WheelProfile,
} from '../types/deviceMapper';
import type { LayoutProfile } from '../types/overlay';

export interface DashPageMeta {
  id: DashPageId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
}

export const DASH_PAGE_LIST: DashPageMeta[] = [
  {
    id: 'race',
    label: 'Course (Défaut)',
    shortLabel: 'RACE',
    description: 'Vue complète Course : Delta, Rapport, MFM Gauche/Droite & Barre Électronique.',
    color: '#ef4444',
  },
  {
    id: 'qualify',
    label: 'Qualif & Delta',
    shortLabel: 'QUAL',
    description: 'Focus chrono pur : barre Delta géante, Est. Lap, Optimal, Best & Secteurs.',
    color: '#a855f7',
  },
  {
    id: 'tyres',
    label: 'Pneus & Châssis',
    shortLabel: 'TYRES',
    description: '4 roues détaillées (Temp I/M/O, Pressions kPa/PSI, Usure %) + Brake Bias.',
    color: '#f59e0b',
  },
  {
    id: 'fuel',
    label: 'Carburant & Pit',
    shortLabel: 'FUEL',
    description: 'Stratégie carburant : Litres restants, Conso 5T, À ajouter, Fenêtre Pit & Pneus.',
    color: '#22c55e',
  },
  {
    id: 'electronics',
    label: 'Électronique & Volant',
    shortLabel: 'ELEC',
    description: 'BB, TC, TC2, ABS, MAP, BMIG, DIFF, ARB + Profil Volant GS V2P actif.',
    color: '#38bdf8',
  },
  {
    id: 'engine',
    label: 'Moteur & Relatif',
    shortLabel: 'ENG',
    description: 'Températures Huile/Eau, Pression, Dégâts, Réparations & Trafic Relatif 5 voitures.',
    color: '#ec4899',
  },
];

export const DASH_PAGE_MAP: Record<DashPageId, DashPageMeta> = DASH_PAGE_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<DashPageId, DashPageMeta>
);

export interface VisualKnobMeta {
  id: string;
  label: string;
  defaultRole: string;
  xPct: number;
  yPct: number;
}

/** Coordinates calibrated on src/assets/wheels/gt3-gs.png (Moza GS V2P) */
export const GSV2P_ROTARY_KNOBS: VisualKnobMeta[] = [
  { id: 'rotary_ebrake', label: 'Rotary E-Brake (Haut G)', defaultRole: 'Libre / E-Brake', xPct: 44, yPct: 42 },
  { id: 'rotary_turbo', label: 'Rotary Turbo (Haut D)', defaultRole: 'Libre / ERS', xPct: 56, yPct: 42 },
  { id: 'rotary_tc', label: 'Rotary TC (Bas G)', defaultRole: 'Sélecteur Profil Volant', xPct: 38, yPct: 55 },
  { id: 'rotary_abs', label: 'Rotary ABS (Bas Centre)', defaultRole: 'Libre / ABS', xPct: 50, yPct: 59 },
  { id: 'rotary_diff', label: 'Rotary DIFF (Bas D)', defaultRole: 'Sélecteur Dash / DDU', xPct: 62, yPct: 55 },
];

export const WHEEL_PROFILE_COLORS = [
  '#ef4444',
  '#f59e0b',
  '#38bdf8',
  '#a855f7',
  '#22c55e',
  '#ec4899',
  '#14b8a6',
  '#eab308',
];

export interface IracingActionPreset {
  id: string;
  category: string;
  label: string;
  shortLabel: string;
  action: MapperOutputAction;
}

export const IRACING_ACTION_PRESETS: IracingActionPreset[] = [
  {
    id: 'bb_plus',
    category: 'Freins & Diff',
    label: 'Brake Bias +',
    shortLabel: 'BB+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad1'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'bb_minus',
    category: 'Freins & Diff',
    label: 'Brake Bias -',
    shortLabel: 'BB-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad2'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'bmig_plus',
    category: 'Freins & Diff',
    label: 'Brake Migration +',
    shortLabel: 'BMIG+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad5'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'bmig_minus',
    category: 'Freins & Diff',
    label: 'Brake Migration -',
    shortLabel: 'BMIG-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad6'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'diff_plus',
    category: 'Freins & Diff',
    label: 'Diff Preload / Entry +',
    shortLabel: 'DIFF+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad7'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'diff_minus',
    category: 'Freins & Diff',
    label: 'Diff Preload / Entry -',
    shortLabel: 'DIFF-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad8'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'diff_exit_plus',
    category: 'Freins & Diff',
    label: 'Diff Exit / Coast +',
    shortLabel: 'D.EX+',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'Numpad7'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'diff_exit_minus',
    category: 'Freins & Diff',
    label: 'Diff Exit / Coast -',
    shortLabel: 'D.EX-',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'Numpad8'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'tc_plus',
    category: 'Électronique',
    label: 'Traction Control +',
    shortLabel: 'TC+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad3'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'tc_minus',
    category: 'Électronique',
    label: 'Traction Control -',
    shortLabel: 'TC-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad4'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'tc2_plus',
    category: 'Électronique',
    label: 'TC2 / Slip +',
    shortLabel: 'TC2+',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'Numpad3'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'tc2_minus',
    category: 'Électronique',
    label: 'TC2 / Slip -',
    shortLabel: 'TC2-',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'Numpad4'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'abs_plus',
    category: 'Électronique',
    label: 'ABS Level +',
    shortLabel: 'ABS+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F1'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'abs_minus',
    category: 'Électronique',
    label: 'ABS Level -',
    shortLabel: 'ABS-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F2'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'map_plus',
    category: 'Électronique',
    label: 'Engine Map +',
    shortLabel: 'MAP+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F3'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'map_minus',
    category: 'Électronique',
    label: 'Engine Map -',
    shortLabel: 'MAP-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F5'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'ers_plus',
    category: 'Électronique',
    label: 'ERS Deploy Mode +',
    shortLabel: 'ERS+',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'F1'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'ers_minus',
    category: 'Électronique',
    label: 'ERS Deploy Mode -',
    shortLabel: 'ERS-',
    action: { kind: 'keyboard', keys: ['Control', 'Shift', 'F2'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'farb_plus',
    category: 'Châssis ARB',
    label: 'ARB Avant +',
    shortLabel: 'FARB+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F6'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'farb_minus',
    category: 'Châssis ARB',
    label: 'ARB Avant -',
    shortLabel: 'FARB-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F7'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'rarb_plus',
    category: 'Châssis ARB',
    label: 'ARB Arrière +',
    shortLabel: 'RARB+',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F8'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'rarb_minus',
    category: 'Châssis ARB',
    label: 'ARB Arrière -',
    shortLabel: 'RARB-',
    action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F9'], mode: 'pulse', durationMs: 45, repeat: 1 },
  },
  {
    id: 'pit_autofuel',
    category: 'Pit & Dash',
    label: 'Auto-Fuel iRacing SDK',
    shortLabel: 'FUEL',
    action: { kind: 'iracing_pit', pitAction: 'auto_fuel' },
  },
  {
    id: 'pit_all_tyres',
    category: 'Pit & Dash',
    label: 'Cocher 4 Pneus Pit',
    shortLabel: '4TYR',
    action: { kind: 'iracing_pit', pitAction: 'tyres_all' },
  },
  {
    id: 'pit_clear_tyres',
    category: 'Pit & Dash',
    label: 'Décocher Pneus Pit',
    shortLabel: 'NOTYR',
    action: { kind: 'iracing_pit', pitAction: 'clear_tyres' },
  },
  {
    id: 'pit_windshield',
    category: 'Pit & Dash',
    label: 'Tearoff Pare-brise',
    shortLabel: 'TEAR',
    action: { kind: 'iracing_pit', pitAction: 'windshield' },
  },
  {
    id: 'dash_next',
    category: 'Pit & Dash',
    label: 'Page Dash suivante',
    shortLabel: 'DASH+',
    action: { kind: 'dash_page_step', direction: 'next' },
  },
  {
    id: 'dash_prev',
    category: 'Pit & Dash',
    label: 'Page Dash précédente',
    shortLabel: 'DASH-',
    action: { kind: 'dash_page_step', direction: 'prev' },
  },
];

export function createGsV2pControlSlots(): WheelControlSlot[] {
  return [
    {
      id: 'left_thumb_up',
      name: 'Molette Pouce Gauche ▲ (+)',
      shortName: 'TH.L ▲',
      group: 'thumb_left',
      kind: 'encoder_up',
      xPct: 26,
      yPct: 33,
      input: null,
    },
    {
      id: 'left_thumb_down',
      name: 'Molette Pouce Gauche ▼ (-)',
      shortName: 'TH.L ▼',
      group: 'thumb_left',
      kind: 'encoder_down',
      xPct: 26,
      yPct: 40,
      input: null,
    },
    {
      id: 'right_thumb_up',
      name: 'Molette Pouce Droite ▲ (+)',
      shortName: 'TH.R ▲',
      group: 'thumb_right',
      kind: 'encoder_up',
      xPct: 74,
      yPct: 33,
      input: null,
    },
    {
      id: 'right_thumb_down',
      name: 'Molette Pouce Droite ▼ (-)',
      shortName: 'TH.R ▼',
      group: 'thumb_right',
      kind: 'encoder_down',
      xPct: 74,
      yPct: 40,
      input: null,
    },
    {
      id: 'btn_fl',
      name: 'Bouton FL (Haut Gauche)',
      shortName: 'FL',
      group: 'buttons_left',
      kind: 'button',
      xPct: 8,
      yPct: 30,
      input: null,
    },
    {
      id: 'btn_box',
      name: 'Bouton BOX (Gauche)',
      shortName: 'BOX',
      group: 'buttons_left',
      kind: 'button',
      xPct: 15,
      yPct: 27,
      input: null,
    },
    {
      id: 'btn_s1',
      name: 'Bouton S1 (Haut Gauche)',
      shortName: 'S1',
      group: 'buttons_left',
      kind: 'button',
      xPct: 23,
      yPct: 26,
      input: null,
    },
    {
      id: 'btn_p',
      name: 'Bouton P (Pit / Gauche)',
      shortName: 'P',
      group: 'buttons_left',
      kind: 'button',
      xPct: 27,
      yPct: 47,
      input: null,
    },
    {
      id: 'btn_r',
      name: 'Bouton R (Radio / Bas G)',
      shortName: 'R',
      group: 'buttons_left',
      kind: 'button',
      xPct: 26,
      yPct: 62,
      input: null,
    },
    {
      id: 'btn_s2',
      name: 'Bouton S2 (Haut Droit)',
      shortName: 'S2',
      group: 'buttons_right',
      kind: 'button',
      xPct: 77,
      yPct: 26,
      input: null,
    },
    {
      id: 'btn_pl',
      name: 'Bouton PL (Pit Limiter)',
      shortName: 'PL',
      group: 'buttons_right',
      kind: 'button',
      xPct: 85,
      yPct: 27,
      input: null,
    },
    {
      id: 'btn_tr',
      name: 'Bouton TR (Haut Droit)',
      shortName: 'TR',
      group: 'buttons_right',
      kind: 'button',
      xPct: 92,
      yPct: 30,
      input: null,
    },
    {
      id: 'btn_wip',
      name: 'Bouton WIP (Essuie-glace)',
      shortName: 'WIP',
      group: 'buttons_right',
      kind: 'button',
      xPct: 73,
      yPct: 47,
      input: null,
    },
    {
      id: 'btn_n',
      name: 'Bouton N (Neutre / Bas D)',
      shortName: 'N',
      group: 'buttons_right',
      kind: 'button',
      xPct: 74,
      yPct: 62,
      input: null,
    },
    {
      id: 'joy_l_up',
      name: 'Funky / Joystick Gauche Haut',
      shortName: 'J.L ▲',
      group: 'joysticks',
      kind: 'joystick',
      xPct: 21,
      yPct: 54,
      input: null,
    },
    {
      id: 'joy_l_down',
      name: 'Funky / Joystick Gauche Bas',
      shortName: 'J.L ▼',
      group: 'joysticks',
      kind: 'joystick',
      xPct: 21,
      yPct: 58,
      input: null,
    },
    {
      id: 'joy_r_up',
      name: 'Funky / Joystick Droit Haut',
      shortName: 'J.R ▲',
      group: 'joysticks',
      kind: 'joystick',
      xPct: 79,
      yPct: 54,
      input: null,
    },
    {
      id: 'joy_r_down',
      name: 'Funky / Joystick Droit Bas',
      shortName: 'J.R ▼',
      group: 'joysticks',
      kind: 'joystick',
      xPct: 79,
      yPct: 58,
      input: null,
    },
  ];
}

export function createDefaultMozaGsV2pConfig(): DeviceMapperConfig {
  const profiles: WheelProfile[] = [
    {
      id: 'wp-1',
      position: 1,
      name: 'Pos 1 · Brake Bias & TC',
      shortName: 'BB / TC',
      color: '#ef4444',
      description: 'Molette gauche = Brake Bias (+/-) · Molette droite = Traction Control (+/-)',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [
        {
          id: 'p1-bb-up',
          label: 'Brake Bias +',
          shortLabel: 'BB+',
          category: 'Freins',
          controlSlotId: 'left_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad1'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p1-bb-dn',
          label: 'Brake Bias -',
          shortLabel: 'BB-',
          category: 'Freins',
          controlSlotId: 'left_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad2'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p1-tc-up',
          label: 'Traction Control +',
          shortLabel: 'TC+',
          category: 'Électronique',
          controlSlotId: 'right_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad3'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p1-tc-dn',
          label: 'Traction Control -',
          shortLabel: 'TC-',
          category: 'Électronique',
          controlSlotId: 'right_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad4'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
      ],
    },
    {
      id: 'wp-2',
      position: 2,
      name: 'Pos 2 · Brake Mig & Diff',
      shortName: 'BMIG / DIFF',
      color: '#f59e0b',
      description: 'Molette gauche = Brake Migration (+/-) · Molette droite = Différentiel (+/-)',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [
        {
          id: 'p2-bmig-up',
          label: 'Brake Migration +',
          shortLabel: 'BMIG+',
          category: 'Freins',
          controlSlotId: 'left_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad5'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p2-bmig-dn',
          label: 'Brake Migration -',
          shortLabel: 'BMIG-',
          category: 'Freins',
          controlSlotId: 'left_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad6'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p2-diff-up',
          label: 'Différentiel +',
          shortLabel: 'DIFF+',
          category: 'Différentiel',
          controlSlotId: 'right_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad7'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p2-diff-dn',
          label: 'Différentiel -',
          shortLabel: 'DIFF-',
          category: 'Différentiel',
          controlSlotId: 'right_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'Numpad8'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
      ],
    },
    {
      id: 'wp-3',
      position: 3,
      name: 'Pos 3 · ABS & Engine Map',
      shortName: 'ABS / MAP',
      color: '#38bdf8',
      description: 'Molette gauche = ABS (+/-) · Molette droite = Cartographie Moteur (+/-)',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [
        {
          id: 'p3-abs-up',
          label: 'ABS Level +',
          shortLabel: 'ABS+',
          category: 'Électronique',
          controlSlotId: 'left_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F1'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p3-abs-dn',
          label: 'ABS Level -',
          shortLabel: 'ABS-',
          category: 'Électronique',
          controlSlotId: 'left_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F2'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p3-map-up',
          label: 'Engine Map +',
          shortLabel: 'MAP+',
          category: 'Moteur',
          controlSlotId: 'right_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F3'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p3-map-dn',
          label: 'Engine Map -',
          shortLabel: 'MAP-',
          category: 'Moteur',
          controlSlotId: 'right_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F5'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
      ],
    },
    {
      id: 'wp-4',
      position: 4,
      name: 'Pos 4 · ARB Avant & Arrière',
      shortName: 'ARB F / R',
      color: '#a855f7',
      description: 'Molette gauche = Barre Anti-Roulis Avant · Molette droite = Barre Anti-Roulis Arrière',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [
        {
          id: 'p4-farb-up',
          label: 'ARB Avant +',
          shortLabel: 'FARB+',
          category: 'Châssis',
          controlSlotId: 'left_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F6'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p4-farb-dn',
          label: 'ARB Avant -',
          shortLabel: 'FARB-',
          category: 'Châssis',
          controlSlotId: 'left_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F7'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p4-rarb-up',
          label: 'ARB Arrière +',
          shortLabel: 'RARB+',
          category: 'Châssis',
          controlSlotId: 'right_thumb_up',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F8'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
        {
          id: 'p4-rarb-dn',
          label: 'ARB Arrière -',
          shortLabel: 'RARB-',
          category: 'Châssis',
          controlSlotId: 'right_thumb_down',
          action: { kind: 'keyboard', keys: ['Control', 'Alt', 'F9'], mode: 'pulse', durationMs: 45, repeat: 1 },
          enabled: true,
        },
      ],
    },
    {
      id: 'wp-5',
      position: 5,
      name: 'Pos 5 · Pit & Stratégie',
      shortName: 'PIT / STRAT',
      color: '#22c55e',
      description: 'Commandes directes SDK iRacing Pit (Auto-Fuel, Pneus) + Navigation Pages Dash',
      selectorInput: null,
      linkedDashPage: '',
      linkedLayoutProfileId: '',
      mappings: [
        {
          id: 'p5-fuel',
          label: 'Auto-Fuel SDK',
          shortLabel: 'AUTO-FUEL',
          category: 'Pit',
          controlSlotId: 'left_thumb_up',
          action: { kind: 'iracing_pit', pitAction: 'auto_fuel' },
          enabled: true,
        },
        {
          id: 'p5-clear-tyres',
          label: 'Décocher Pneus Pit',
          shortLabel: 'NO TYRES',
          category: 'Pit',
          controlSlotId: 'left_thumb_down',
          action: { kind: 'iracing_pit', pitAction: 'clear_tyres' },
          enabled: true,
        },
        {
          id: 'p5-dash-next',
          label: 'Page Dash Suivante',
          shortLabel: 'DASH +',
          category: 'Dash',
          controlSlotId: 'right_thumb_up',
          action: { kind: 'dash_page_step', direction: 'next' },
          enabled: true,
        },
        {
          id: 'p5-dash-prev',
          label: 'Page Dash Précédente',
          shortLabel: 'DASH -',
          category: 'Dash',
          controlSlotId: 'right_thumb_down',
          action: { kind: 'dash_page_step', direction: 'prev' },
          enabled: true,
        },
      ],
    },
  ];

  return {
    version: 1,
    enabled: true,
    wheelPreset: 'moza-gs-v2p',
    activeProfileId: profiles[0].id,
    activeDashSlotId: 'dash-1',
    activeDashPage: 'race',
    controlSlots: createGsV2pControlSlots(),
    profileRotary: {
      enabled: true,
      visualKnobId: 'rotary_tc',
      hardwareMode: 'both',
      prevInput: null,
      nextInput: null,
      wrapAround: true,
      debounceMs: 60,
    },
    profiles,
    dashRotary: {
      enabled: true,
      visualKnobId: 'rotary_diff',
      hardwareMode: 'both',
      prevInput: null,
      nextInput: null,
      wrapAround: true,
      debounceMs: 100,
      slots: DASH_PAGE_LIST.map((pg, idx) => ({
        id: `dash-${idx + 1}`,
        position: idx + 1,
        name: `Dash ${idx + 1} · ${pg.label}`,
        shortName: pg.shortLabel,
        color: pg.color,
        selectorInput: null,
        target: { kind: 'dash_page', page: pg.id },
      })),
    },
    globalMappings: [],
  };
}

export function createDefaultGenericConfig(): DeviceMapperConfig {
  const base = createDefaultMozaGsV2pConfig();
  return {
    ...base,
    wheelPreset: 'generic',
  };
}

export function normalizeDeviceMapperConfig(
  raw?: Partial<DeviceMapperConfig> | null
): DeviceMapperConfig {
  const def = createDefaultMozaGsV2pConfig();
  if (!raw || typeof raw !== 'object') return def;

  const profiles =
    Array.isArray(raw.profiles) && raw.profiles.length > 0
      ? raw.profiles.map((p, idx) => ({
          id: String(p.id || `wp-${idx + 1}`),
          position: typeof p.position === 'number' ? p.position : idx + 1,
          name: String(p.name || `Pos ${idx + 1}`),
          shortName: String(p.shortName || `P${idx + 1}`),
          color: String(p.color || WHEEL_PROFILE_COLORS[idx % WHEEL_PROFILE_COLORS.length]),
          description: p.description ?? '',
          selectorInput: p.selectorInput ?? null,
          linkedDashPage: p.linkedDashPage ?? '',
          linkedLayoutProfileId: p.linkedLayoutProfileId ?? '',
          mappings: Array.isArray(p.mappings) ? p.mappings : [],
        }))
      : def.profiles;

  const dashSlots =
    raw.dashRotary && Array.isArray(raw.dashRotary.slots) && raw.dashRotary.slots.length > 0
      ? raw.dashRotary.slots
      : def.dashRotary.slots;

  const controlSlots =
    Array.isArray(raw.controlSlots) && raw.controlSlots.length > 0
      ? raw.controlSlots
      : def.controlSlots;

  const activeProfileId = profiles.some((p) => p.id === raw.activeProfileId)
    ? String(raw.activeProfileId)
    : profiles[0].id;

  const activeDashSlotId = dashSlots.some((s) => s.id === raw.activeDashSlotId)
    ? String(raw.activeDashSlotId)
    : dashSlots[0].id;

  const activeDashPage: DashPageId =
    raw.activeDashPage && raw.activeDashPage in DASH_PAGE_MAP ? raw.activeDashPage : 'race';

  return {
    version: 1,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    wheelPreset: raw.wheelPreset === 'generic' ? 'generic' : 'moza-gs-v2p',
    activeProfileId,
    activeDashSlotId,
    activeDashPage,
    controlSlots,
    profileRotary: {
      ...def.profileRotary,
      ...(raw.profileRotary ?? {}),
    },
    profiles,
    dashRotary: {
      ...def.dashRotary,
      ...(raw.dashRotary ?? {}),
      slots: dashSlots,
    },
    globalMappings: Array.isArray(raw.globalMappings) ? raw.globalMappings : [],
  };
}

const KEY_DISPLAY_NAMES: Record<string, string> = {
  Control: 'Ctrl',
  LControl: 'LCtrl',
  RControl: 'RCtrl',
  Shift: 'Shift',
  LShift: 'LShift',
  RShift: 'RShift',
  Alt: 'Alt',
  LAlt: 'LAlt',
  RAlt: 'AltGr',
  Space: 'Espace',
  Enter: 'Entrée',
  NumpadEnter: 'NumEntrée',
  NumpadAdd: 'Num+',
  NumpadSubtract: 'Num-',
  NumpadMultiply: 'Num*',
  NumpadDivide: 'Num/',
  NumpadDecimal: 'Num.',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backspace: 'Retour',
  Delete: 'Suppr',
  Insert: 'Inser',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Escape: 'Échap',
};

export function formatKeyCode(code: string): string {
  if (code in KEY_DISPLAY_NAMES) return KEY_DISPLAY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
  return code;
}

export function formatKeyCombo(keys: string[]): string {
  if (!keys || keys.length === 0) return 'Aucune touche';
  return keys.map(formatKeyCode).join(' + ');
}

export function formatDashTargetSummary(
  target: DashRotaryTarget,
  layoutProfiles?: LayoutProfile[]
): string {
  if (target.kind === 'dash_page') {
    const pg = DASH_PAGE_MAP[target.page];
    return pg ? `Page Dash : ${pg.label}` : `Page Dash : ${target.page}`;
  }
  if (target.kind === 'layout_profile') {
    const prof = layoutProfiles?.find((p) => p.id === target.profileId);
    return `Profil Overlays : ${prof?.name ?? target.profileId}`;
  }
  if (target.kind === 'dash_mfm') {
    const side = target.side === 'left' ? 'MFM G' : 'MFM D';
    return `${side} → ${target.module.toUpperCase()}`;
  }
  return `Dash URL : ${target.url || '(vide)'}`;
}

export function formatActionSummary(
  action: MapperOutputAction,
  layoutProfiles?: LayoutProfile[]
): string {
  switch (action.kind) {
    case 'keyboard': {
      const combo = formatKeyCombo(action.keys);
      const modeTag = action.mode === 'hold' ? ' [HOLD]' : '';
      return `${combo}${modeTag}`;
    }
    case 'vjoy':
      return `vJoy #${action.device} · Btn ${action.button}${action.mode === 'hold' ? ' [HOLD]' : ''}`;
    case 'dash_page':
      return `Dash → ${DASH_PAGE_MAP[action.page]?.shortLabel ?? action.page}`;
    case 'dash_page_step':
      return action.direction === 'next' ? 'Dash Page +1' : 'Dash Page -1';
    case 'dash_mfm':
      return `${action.side === 'left' ? 'MFM G' : 'MFM D'} → ${action.module.toUpperCase()}`;
    case 'layout_profile': {
      const prof = layoutProfiles?.find((p) => p.id === action.profileId);
      return `Layout → ${prof?.name ?? action.profileId}`;
    }
    case 'dash_url':
      return `Dash Web → ${action.url}`;
    case 'iracing_pit': {
      const map: Record<string, string> = {
        auto_fuel: 'iRacing Auto-Fuel SDK',
        tyres_all: 'iRacing 4 Pneus Pit',
        clear_tyres: 'iRacing Décocher Pneus',
        windshield: 'iRacing Tearoff',
        fast_repair: 'iRacing Fast Repair',
        clear: 'iRacing Clear Pit',
      };
      return map[action.pitAction] ?? action.pitAction;
    }
    case 'overlay_cmd':
      return action.cmd === 'toggle_lock' ? 'Verrouiller / Déverrouiller' : 'Afficher / Masquer Overlays';
    case 'wheel_profile_step':
      return action.direction === 'next' ? 'Profil Volant +1' : 'Profil Volant -1';
    default:
      return 'Action';
  }
}
