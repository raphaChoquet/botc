import { Injectable, signal, computed } from '@angular/core';
import { Game, Player, COMPOSITION } from './models';
import { ROLE_MAP } from './data/roles';

const STORAGE_KEY = 'botc-games-v1';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

@Injectable({ providedIn: 'root' })
export class GameService {
  games = signal<Game[]>(this.load());
  currentId = signal<string | null>(null);

  current = computed(() =>
    this.games().find(g => g.id === this.currentId()) ?? null
  );

  view = computed(() => {
    const g = this.current();
    if (!g) return 'home';
    if (g.status === 'setup') return 'setup';
    if (g.status === 'assign') return 'assign';
    return 'play';
  });

  // ---- Persistance ----
  private load(): Game[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  private persist(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.games()));
  }

  private update(id: string, patch: Partial<Game> | ((g: Game) => Partial<Game>)): void {
    this.games.update(list => list.map(g => {
      if (g.id !== id) return g;
      const p = typeof patch === 'function' ? patch(g) : patch;
      return { ...g, ...p };
    }));
    this.persist();
  }

  // ---- Création / suppression ----
  newGame(name: string): void {
    const g: Game = {
      id: uid(),
      name: name || `Partie du ${new Date().toLocaleDateString('fr-FR')}`,
      createdAt: Date.now(),
      status: 'setup',
      setupStep: 1,
      players: [],
      roleIds: [],
      bluffs: [],
      dayNumber: 1,
      phase: 'night',
      nightStep: 0,
      log: [],
    };
    this.games.update(list => [g, ...list]);
    this.persist();
    this.currentId.set(g.id);
  }

  duplicate(id: string): void {
    const g = this.games().find(x => x.id === id);
    if (!g) return;
    // Copie remise à l'état "avant lancement" : mêmes joueurs, même composition,
    // rôles non attribués, aucun empoisonnement/protection/exécution, journal vide.
    const copy: Game = JSON.parse(JSON.stringify(g));
    copy.id = uid();
    copy.name = g.name + ' (copie)';
    copy.createdAt = Date.now();
    copy.status = g.status === 'setup' ? 'setup' : 'assign';
    copy.setupStep = g.status === 'setup' ? g.setupStep : 3;
    copy.phase = 'night';
    copy.dayNumber = 1;
    copy.nightStep = 0;
    copy.log = [];
    copy.winner = undefined;
    copy.slayerUsed = false;
    copy.virginUsed = false;
    copy.players.forEach(p => {
      p.roleId = null;
      p.alive = true;
      p.drunk = false;
      p.decoy = false;
      p.poisoned = false;
      p.shielded = false;
      p.executed = false;
      p.diedTonight = false;
    });
    this.games.update(list => [copy, ...list]);
    this.persist();
  }

  delete(id: string): void {
    this.games.update(list => list.filter(g => g.id !== id));
    this.persist();
    if (this.currentId() === id) this.currentId.set(null);
  }

  open(id: string): void { this.currentId.set(id); }
  backHome(): void { this.currentId.set(null); }

  // ---- Préparation ----
  setSetupStep(step: 1 | 2 | 3 | 4): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, { setupStep: step });
  }

  addPlayer(name: string): void {
    const g = this.current(); if (!g || !name.trim()) return;
    this.update(g.id, gm => ({
      players: [...gm.players, {
        id: uid(), name: name.trim(), seat: gm.players.length + 1,
        roleId: null, alive: true, drunk: false, decoy: false,
        poisoned: false, shielded: false, executed: false, diedTonight: false, notes: ''
      } as Player]
    }));
  }

  removePlayer(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.filter(p => p.id !== pid).map((p, i) => ({ ...p, seat: i + 1 }))
    }));
  }

  renommerJoueur(pid: string, name: string): void {
    const g = this.current(); if (!g) return;
    const n = name.trim();
    if (!n) return; // pas de nom vide
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid ? { ...p, name: n } : p)
    }));
  }

  renommerPartie(name: string): void {
    const g = this.current(); if (!g) return;
    const n = name.trim();
    if (!n) return;
    this.update(g.id, { name: n });
  }

  movePlayer(pid: string, dir: -1 | 1): void {
    const g = this.current(); if (!g) return;
    const players = [...g.players].sort((a, b) => a.seat - b.seat);
    const idx = players.findIndex(p => p.id === pid);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= players.length) return;
    [players[idx], players[target]] = [players[target], players[idx]];
    this.update(g.id, { players: players.map((p, i) => ({ ...p, seat: i + 1 })) });
  }

  toggleRole(roleId: string): boolean {
    const g = this.current(); if (!g) return false;
    const has = g.roleIds.includes(roleId);
    const role = ROLE_MAP[roleId];
    if (!has) {
      const comp = COMPOSITION[g.players.length];
      if (comp) {
        // Drunk en jeu : 1 Villageois supplémentaire (jeton apparent du Drunk)
        const drunkInPlay = roleId === 'drunk' || g.roleIds.includes('drunk');
        // Baron en jeu : 2 Extérieurs supplémentaires, 2 Villageois en moins
        const baronInPlay = roleId === 'baron' || g.roleIds.includes('baron');
        const baronExtra = baronInPlay ? 2 : 0;
        const count = g.roleIds.filter(r => ROLE_MAP[r].team === role.team).length;
        const max = role.team === 'townsfolk'
          ? comp.townsfolk - baronExtra + (drunkInPlay ? 1 : 0)
          : role.team === 'outsider' ? comp.outsiders + baronExtra
          : role.team === 'minion' ? comp.minions : comp.demon;
        if (count >= max) return false;
      }
    }
    this.update(g.id, gm => ({
      roleIds: has ? gm.roleIds.filter(r => r !== roleId) : [...gm.roleIds, roleId]
    }));
    return true;
  }

  toggleBluff(roleId: string): void {
    const g = this.current(); if (!g) return;
    const has = g.bluffs.includes(roleId);
    if (has) {
      this.update(g.id, { bluffs: g.bluffs.filter(r => r !== roleId) });
    } else if (g.bluffs.length < 3 && !g.roleIds.includes(roleId)) {
      this.update(g.id, { bluffs: [...g.bluffs, roleId] });
    }
  }

  compositionOk(): boolean {
    const g = this.current(); if (!g) return false;
    const comp = COMPOSITION[g.players.length];
    if (!comp) return false;
    const count = (t: string) => g.roleIds.filter(r => ROLE_MAP[r].team === t).length;
    // Drunk en jeu : 1 Villageois apparent supplémentaire, non pioché
    const extra = g.roleIds.includes('drunk') ? 1 : 0;
    // Baron en jeu : 2 Extérieurs supplémentaires, 2 Villageois en moins
    const baronExtra = g.roleIds.includes('baron') ? 2 : 0;
    return count('townsfolk') === comp.townsfolk - baronExtra + extra
      && count('outsider') === comp.outsiders + baronExtra
      && count('minion') === comp.minions
      && count('demon') === comp.demon
      && g.roleIds.length === g.players.length + extra;
  }

  goAssign(): void {
    const g = this.current(); if (!g) return;
    if (this.compositionOk()) this.update(g.id, { status: 'assign' });
  }

  backToSetup(): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, { status: 'setup', setupStep: 3 });
  }

  // ---- Attribution des rôles ----
  assignRole(pid: string, roleId: string | null): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid ? { ...p, roleId } : p)
    }));
  }

  togglePlayerFlag(pid: string, flag: 'drunk' | 'decoy'): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => {
        if (p.id === pid) {
          // Ivre et fausse piste sont uniques : en activer un le déplace.
          if (flag === 'decoy' && !p.decoy) return { ...p, decoy: true };
          if (flag === 'drunk' && !p.drunk) return { ...p, drunk: true };
          return { ...p, [flag]: !p[flag] };
        }
        return { ...p, [flag]: false };
      })
    }));
  }

  startGame(): void {
    const g = this.current(); if (!g) return;
    if (g.players.some(p => !p.roleId)) return;
    this.update(g.id, gm => ({
      status: 'playing',
      dayNumber: 1,
      phase: 'night',
      nightStep: 0,
      log: [...gm.log, 'Nuit 1 : la partie commence.']
    }));
  }

  // ---- Déroulement de la partie ----
  nextNightStep(totalSteps: number): void {
    const g = this.current(); if (!g) return;
    if (g.nightStep < totalSteps - 1) {
      this.update(g.id, gm => ({ nightStep: gm.nightStep + 1 }));
    } else {
      // Fin de la nuit -> journée
      this.update(g.id, gm => ({
        phase: 'day',
        nightStep: 0,
        log: [...gm.log, `Nuit ${gm.dayNumber} terminée. Jour ${gm.dayNumber} : discussions.`]
      }));
    }
  }

  startVote(): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, { phase: 'vote' });
  }

  killPlayer(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid ? { ...p, alive: false, diedTonight: true } : p),
      log: [...gm.log, `Nuit ${gm.dayNumber} : ${gm.players.find(p => p.id === pid)?.name} meurt dans la nuit.`]
    }));
    this.checkFin();
  }

  /** Détection automatique des fins de partie (TB). */
  checkFin(executedPid?: string | null, noExec = false): void {
    const g = this.current(); if (!g || g.phase === 'finished' || this.pendingFin()) return;
    const vivants = g.players.filter(p => p.alive);

    // 1. Le Saint est exécuté : victoire du Mal
    if (executedPid) {
      const ex = g.players.find(p => p.id === executedPid);
      if (ex && ex.roleId === 'saint') {
        this.finPartie('evil', 'Le Saint a été exécuté : Victoire du Mal ! 😈');
        return;
      }
    }

    // 2. Maire en vie, 3 survivants, aucune exécution : victoire du Bien
    if (noExec && vivants.length === 3 && vivants.some(p => p.roleId === 'mayor')) {
      this.finPartie('good', '3 survivants, aucune exécution et le Maire est en vie : Victoire du Bien ! 🎉 (pouvoir du Maire)');
      return;
    }

    // 3. Le Démon est mort
    const demon = vivants.find(p => p.roleId && ROLE_MAP[p.roleId!].team === 'demon');
    if (!demon) {
      // Scarlet Woman vivante, sobre, 5+ vivants : elle devient le nouvel Imp
      const sw = vivants.find(p => p.roleId === 'scarletwoman' && !p.drunk && !p.poisoned);
      if (sw && vivants.length >= 5) {
        this.update(g.id, gm => ({
          players: gm.players.map(p => p.id === sw.id ? { ...p, roleId: 'imp' } : p),
          log: [...gm.log, `La Femme Écarlate (${sw.name}) devient le nouvel Imp !`]
        }));
        return;
      }
      this.finPartie('good', 'Le Démon est mort sans successeur : Victoire du Bien ! 🎉');
      return;
    }

    // 4. Il ne reste que 2 survivants : victoire du Mal
    if (vivants.length <= 2) {
      this.finPartie('evil', 'Il ne reste que 2 survivants : Victoire du Mal ! 😈');
    }
  }

  /** Fin de partie détectée, en attente de validation par le MJ. */
  readonly pendingFin = signal<{ winner: 'good' | 'evil'; message: string } | null>(null);

  private finPartie(winner: 'good' | 'evil', message: string): void {
    this.pendingFin.set({ winner, message });
  }

  confirmerFin(): void {
    const p = this.pendingFin(); const g = this.current();
    if (!p || !g) return;
    this.update(g.id, gm => ({
      status: 'over', phase: 'finished', winner: p.winner,
      log: [...gm.log, p.message]
    }));
    this.pendingFin.set(null);
  }

  annulerFin(): void {
    this.pendingFin.set(null);
  }

  revivePlayer(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid
        ? { ...p, alive: true, diedTonight: false, executed: false } : p)
    }));
  }

  executePlayer(pid: string | null): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid
        ? { ...p, alive: false, executed: true, diedTonight: false } : { ...p, diedTonight: false }),
      log: pid ? [...gm.log, `Jour ${gm.dayNumber} : exécution de ${gm.players.find(p => p.id === pid)?.name}.`]
               : [...gm.log, `Jour ${gm.dayNumber} : personne n'a été exécuté.`]
    }));
    this.checkFin(pid, pid === null);
  }

  nextNight(): void {
    const g = this.current(); if (!g || g.phase === 'finished') return;
    this.update(g.id, gm => ({
      phase: 'night',
      dayNumber: gm.dayNumber + 1,
      nightStep: 0,
      players: gm.players.map(p => ({ ...p, diedTonight: false, shielded: false }))
    }));
  }

  setWinner(w: 'good' | 'evil'): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      status: 'over', phase: 'finished', winner: w,
      log: [...gm.log, `Fin de partie : victoire ${w === 'good' ? 'du Bien' : 'du Mal'} !`]
    }));
  }

  togglePoisoned(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => p.id === pid ? { ...p, poisoned: !p.poisoned } : p)
    }));
  }

  /** Choix du Monk : protège la cible (et retire la protection de tout le monde d'abord). */
  proteger(pid: string | null): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => ({
        ...p,
        shielded: pid !== null && p.id === pid
      })),
      log: pid
        ? [...gm.log, `Nuit ${gm.dayNumber} : le Moine protège ${gm.players.find(p => p.id === pid)?.name}.`]
        : gm.log
    }));
  }

  estProtege(pid: string): boolean {
    return !!this.current()?.players.find(p => p.id === pid)?.shielded;
  }

  /** Le Monk en jeu (protège réellement seulement s'il est vivant, sobre et non empoisonné). */
  monkProtegeReellement(): boolean {
    const moine = this.current()?.players.find(p => p.roleId === 'monk');
    return !!moine && moine.alive && !moine.drunk && !moine.poisoned;
  }

  /** Ajoute une entrée au journal pour la nuit en cours. */
  logNuit(message: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      log: [...gm.log, `Nuit ${gm.dayNumber} : ${message}`]
    }));
  }

  /** L'Imp attaque une cible "protégée" par un Monk ivre/empoisonné : la protection échoue. */
  logMonkDefaillant(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      log: [...gm.log, `Nuit ${gm.dayNumber} : la protection du Moine (ivre ou empoisonné) a échoué : ${gm.players.find(p => p.id === pid)?.name} meurt.`]
    }));
  }

  /** L'Imp attaque une cible protégée par le Monk : personne ne meurt. */
  logImpProtege(pid: string): void {
    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      log: [...gm.log, `Nuit ${gm.dayNumber} : l'Imp attaque ${gm.players.find(p => p.id === pid)?.name} mais le Monk le protège : personne ne meurt.`]
    }));
  }

  /** Choix du Poisoner : empoisonne la cible (et dépoisone tout le monde d'abord). */
  empoisonner(pid: string | null): void {    const g = this.current(); if (!g) return;
    this.update(g.id, gm => ({
      players: gm.players.map(p => ({
        ...p,
        poisoned: pid !== null && p.id === pid
      })),
      log: pid
        ? [...gm.log, `Nuit ${gm.dayNumber} : l'Empoisonneur empoisonne ${gm.players.find(p => p.id === pid)?.name}.`]
        : gm.log
    }));
  }

  // ---- Pouvoirs de journée ----

  /** Tir du Slayer : tue la cible si c'est le Démon. Consommé dans tous les cas. */
  slayerShot(targetId: string): string {
    const g = this.current(); if (!g) return '';
    const target = g.players.find(p => p.id === targetId);
    if (!target) return '';
    const estDemon = target.roleId === 'imp';
    if (estDemon) {
      this.update(g.id, gm => ({
        slayerUsed: true,
        players: gm.players.map(p => p.id === targetId ? { ...p, alive: false } : p),
        log: [...gm.log, `Jour ${gm.dayNumber} : le Tueur tire sur ${target.name}... c'était le Démon ! Il meurt.`]
      }));
      this.checkFin();
      return `💥 ${target.name} était le Démon : il meurt ! (Femme Écarlate gérée automatiquement si 5+ vivants.)`;
    }
    this.update(g.id, gm => ({
      slayerUsed: true,
      log: [...gm.log, `Jour ${gm.dayNumber} : le Tueur tire sur ${target.name}... rien ne se passe.`]
    }));
    return `😅 ${target.name} n'est pas le Démon : rien ne se passe. Le tir est consommé.`;
  }

  /** Virgin nominée : si le nominateur est un Villageois, il est exécuté immédiatement. */
  virginTrigger(nominatorId: string): string {
    const g = this.current(); if (!g) return '';
    const nominator = g.players.find(p => p.id === nominatorId);
    if (!nominator) return '';
    const estTs = !!nominator.roleId && ROLE_MAP[nominator.roleId].team === 'townsfolk';
    if (estTs && !nominator.drunk) {
      this.update(g.id, gm => ({
        virginUsed: true,
        players: gm.players.map(p => p.id === nominatorId
          ? { ...p, alive: false, executed: true } : p),
        log: [...gm.log, `Jour ${gm.dayNumber} : ${nominator.name} nomme la Vierge... il est Villageois : il est exécuté immédiatement !`]
      }));
      return `⚡ ${nominator.name} est Villageois : il est exécuté immédiatement !`;
    }
    return `✅ ${nominator.name} n'est pas Villageois (ou la Vierge est ivre/empoisonnée) : rien ne se passe. Le pouvoir reste disponible.`;
  }
}
