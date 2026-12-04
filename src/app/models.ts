// ===== Modèles de données Blood on the Clocktower =====

export type Team = 'townsfolk' | 'outsider' | 'minion' | 'demon';

export interface Role {
  id: string;
  name: string;
  team: Team;
  ability: string;
  // Actions de nuit (texte Storyteller)
  firstNight: boolean;      // agit la première nuit
  otherNights: boolean;    // agit les nuits suivantes
  firstNightText?: string;  // instruction ST première nuit
  otherNightText?: string;  // instruction ST autres nuits
  firstNightOrder?: number;
  otherNightOrder?: number;
}

export interface Player {
  id: string;
  name: string;
  seat: number;             // position à table (1 = premier)
  roleId: string | null;    // rôle pioché
  alive: boolean;
  drunk: boolean;           // ivre (pas forcément le rôle Drunk)
  decoy: boolean;           // fausse piste de la Voyante
  poisoned: boolean;        // empoisonné (mis à jour chaque nuit)
  shielded: boolean;        // protégé par le Monk cette nuit
  executed: boolean;        // mort par exécution
  diedTonight: boolean;     // mort cette nuit (pour Ravenkeeper)
  notes: string;
}

export type GameStatus = 'setup' | 'assign' | 'playing' | 'over';
export type Phase = 'night' | 'day' | 'vote' | 'finished';

export interface Game {
  id: string;
  name: string;
  createdAt: number;
  status: GameStatus;
  setupStep: 1 | 2 | 3 | 4;
  players: Player[];
  roleIds: string[];        // rôles sélectionnés (composition)
  bluffs: string[];         // 3 bluffs du Démon
  dayNumber: number;        // 1 = première nuit/journée
  phase: Phase;
  nightStep: number;        // étape courante de la nuit
  log: string[];            // historique
  winner?: 'good' | 'evil';
  slayerUsed?: boolean;     // le Slayer a utilisé son tir
  virginUsed?: boolean;     // la Virgin a déjà été nominée (pouvoir consommé)
}

// Répartition officielle Trouble Brewing selon le nombre de joueurs
export const COMPOSITION: Record<number, { townsfolk: number; outsiders: number; minions: number; demon: number }> = {
  5:  { townsfolk: 3, outsiders: 0, minions: 1, demon: 1 },
  6:  { townsfolk: 3, outsiders: 1, minions: 1, demon: 1 },
  7:  { townsfolk: 5, outsiders: 0, minions: 1, demon: 1 },
  8:  { townsfolk: 5, outsiders: 1, minions: 1, demon: 1 },
  9:  { townsfolk: 5, outsiders: 2, minions: 1, demon: 1 },
  10: { townsfolk: 7, outsiders: 0, minions: 2, demon: 1 },
  11: { townsfolk: 7, outsiders: 1, minions: 2, demon: 1 },
  12: { townsfolk: 7, outsiders: 2, minions: 2, demon: 1 },
  13: { townsfolk: 9, outsiders: 0, minions: 3, demon: 1 },
  14: { townsfolk: 9, outsiders: 1, minions: 3, demon: 1 },
  15: { townsfolk: 9, outsiders: 2, minions: 3, demon: 1 },
};
