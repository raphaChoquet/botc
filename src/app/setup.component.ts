import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './game.service';
import { TB_ROLES, ROLE_MAP, TEAM_LABEL } from './data/roles';
import { COMPOSITION } from './models';

@Component({
  selector: 'app-setup',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page">
      <button class="retour" (click)="svc.backHome()">← Accueil</button>
      <h1>
        🎯 {{ g().name }}
        <button class="edit-nom" (click)="editionNom = !editionNom" title="Renommer la partie">✏️</button>
      </h1>
      <div class="ajout" *ngIf="editionNom">
        <input #nomPartie [value]="g().name" placeholder="Nom de la partie"
               (keydown.enter)="svc.renommerPartie(nomPartie.value); editionNom = false" />
        <button class="primary" (click)="svc.renommerPartie(nomPartie.value); editionNom = false">Enregistrer</button>
      </div>

      <div class="steps">
        <div [class.actif]="g().setupStep === 1">1. Joueurs</div>
        <div [class.actif]="g().setupStep === 2">2. Rôles</div>
        <div [class.actif]="g().setupStep === 3">3. Bluffs</div>
        <div [class.actif]="g().setupStep === 4">4. Récap</div>
      </div>

      <!-- ÉTAPE 1 : joueurs -->
      <ng-container *ngIf="g().setupStep === 1">
        <div class="card">
          <h2>Joueurs ({{ g().players.length }})</h2>
          <div class="ajout">
            <input #nom placeholder="Nom du joueur" (keydown.enter)="ajouter(nom); nom.value = ''" />
            <button class="primary" (click)="ajouter(nom); nom.value = ''">Ajouter</button>
          </div>
          <p class="meta" *ngIf="!comp()">⚠️ Trouble Brewing se joue de 5 à 15 joueurs.</p>

          <div class="joueur" *ngFor="let p of joueurs()">
            <span class="num">{{ p.seat }}</span>
            <input class="nom" [value]="p.name" title="Modifier le nom"
                   (input)="svc.renommerJoueur(p.id, $any($event.target).value)"
                   (keydown.enter)="$any($event.target).blur()" />
            <span class="fleches">
              <button (click)="svc.movePlayer(p.id, -1)" title="Monter">▲</button>
              <button (click)="svc.movePlayer(p.id, 1)" title="Descendre">▼</button>
              <button class="danger" (click)="svc.removePlayer(p.id)">✕</button>
            </span>
          </div>
        </div>
        <button class="primary gros" [disabled]="!comp()" (click)="svc.setSetupStep(2)">
          Étape suivante : choisir les rôles →
        </button>
      </ng-container>

      <!-- ÉTAPE 2 : rôles -->
      <ng-container *ngIf="g().setupStep === 2">
        <div class="card">
          <h2>Composition pour {{ g().players.length }} joueurs</h2>
          <div class="comp">
            <span>🧑‍🌾 {{ comp()?.townsfolk}} Villageois</span>
            <span>🧩 {{ comp()?.outsiders}} Extérieurs</span>
            <span>😈 {{ comp()?.minions}} Serviteurs</span>
            <span>🩸 {{ comp()?.demon}} Démon</span>
          </div>
          <p class="meta">Sélectionne {{ g().players.length }} rôles. Le Baron ajoute 2 Extérieurs supplémentaires (retire 2 Villageois).</p>
          <p class="meta drunk" *ngIf="estSelectionne('drunk')">
            🍺 Le Drunk est en jeu : sélectionne <strong>1 Villageois supplémentaire</strong>.
            C'est le rôle que le joueur Drunk croira avoir (jeton apparent, non pioché par les autres).
          </p>
        </div>

        <div class="card" *ngFor="let team of teams">
          <h3>{{ team.label }} <span class="compte">{{ nbSelectionnes(team.id) }} / {{ maxEquipe(team.id) }}</span></h3>
          <div class="role" *ngFor="let r of rolesOf(team.id)"
               [class.sel]="estSelectionne(r.id)"
               [class.off]="equipePleine(team.id) && !estSelectionne(r.id)"
               (click)="clickRole(r.id, team.label)">
            <img [ngClass]="'role-icon ring-' + r.team" [src]="'icons/' + r.id + '.webp'" [alt]="r.name" loading="lazy">
            <div>
              <strong>{{ r.name }}</strong>
              <div class="ability">{{ r.ability }}</div>
            </div>
            <span class="check">{{ estSelectionne(r.id) ? '✓' : '' }}</span>
          </div>
        </div>

        <div class="nav">
          <button (click)="svc.setSetupStep(1)">← Joueurs</button>
          <button class="primary" [disabled]="!svc.compositionOk()" (click)="svc.setSetupStep(3)">
            Étape suivante : bluffs du Démon →
          </button>
        </div>
      </ng-container>

      <!-- ÉTAPE 3 : bluffs -->
      <ng-container *ngIf="g().setupStep === 3">
        <div class="card">
          <h2>🎭 Bluffs du Démon</h2>
          <p class="meta">Le Démon connaît 3 personnages qui ne sont <strong>pas en jeu</strong>,
          pour se faire passer pour un bon joueur. Choisis-en 3 (rôles bons, non sélectionnés).</p>
          <div class="bluffs">
            <span class="bluff" *ngFor="let b of g().bluffs">{{ nomRole(b) }} <button (click)="svc.toggleBluff(b)">✕</button></span>
          </div>
        </div>
        <div class="card">
          <h3>Rôles disponibles</h3>
          <div class="role petit" *ngFor="let r of bonsRoles()"
               [class.sel]="estBluff(r.id)"
               [class.off]="estSelectionne(r.id)"
               (click)="!estSelectionne(r.id) && svc.toggleBluff(r.id)">
            <img [ngClass]="'role-icon ring-' + r.team" [src]="'icons/' + r.id + '.webp'" [alt]="r.name" loading="lazy">
            <div><strong>{{ r.name }}</strong> <span class="ability">{{ r.ability }}</span></div>
            <span class="check">{{ estBluff(r.id) ? '✓' : '' }}</span>
          </div>
        </div>
        <div class="nav">
          <button (click)="svc.setSetupStep(2)">← Rôles</button>
          <button class="primary" [disabled]="g().bluffs.length !== 3" (click)="svc.setSetupStep(4)">
            Étape suivante : récapitulatif →
          </button>
        </div>
      </ng-container>

      <!-- ÉTAPE 4 : récapitulatif -->
      <ng-container *ngIf="g().setupStep === 4">
        <div class="card">
          <h2>📋 Récapitulatif — {{ g().name }}</h2>
          <div class="comp">
            <span>🧑‍🌾 {{ g().players.length }} joueurs</span>
            <span>🧩 {{ comp()?.townsfolk }} Vill. / {{ comp()?.outsiders }} Ext.</span>
            <span>😈 {{ comp()?.minions }} Serv. / 🩸 {{ comp()?.demon }} Démon</span>
          </div>
          <p class="meta" *ngIf="estSelectionne('drunk')">
            🍺 Ivrogne en jeu : 1 Villageois supplémentaire sélectionné (le jeton apparent de l'Ivrogne).
          </p>
        </div>

        <div class="card" *ngFor="let team of teams">
          <h3>{{ team.label }} <span class="compte">{{ rolesSelectionnes(team.id).length }}</span></h3>
          <div class="role recap" *ngFor="let r of rolesSelectionnes(team.id)">
            <img [ngClass]="'role-icon ring-' + r.team" [src]="'icons/' + r.id + '.webp'" [alt]="r.name">
            <div><strong>{{ r.name }}</strong>
              <div class="ability">{{ r.ability }}</div>
            </div>
          </div>
          <p class="meta" *ngIf="!rolesSelectionnes(team.id).length">Aucun rôle dans cette équipe.</p>
        </div>

        <div class="card">
          <h3>🎭 Bluffs du Démon</h3>
          <div class="bluffs">
            <span class="bluff" *ngFor="let b of g().bluffs">{{ nomRole(b) }}</span>
          </div>
          <p class="meta">Ces 3 personnages ne sont pas en jeu : le Démon pourra se faire passer pour l'un d'eux.</p>
        </div>

        <div class="nav">
          <button (click)="svc.setSetupStep(3)">← Bluffs</button>
          <button class="primary" (click)="terminerSetup()">Préparation terminée ✓</button>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .page { max-width: 640px; margin: 0 auto; padding: 1rem; }
    .retour { background: none; border: none; color: #b81f2e; cursor: pointer; padding: 0; font-size: 1rem; }
    h1 { margin: 0.5rem 0 1rem; }
    .steps { display: flex; gap: 0.3rem; margin-bottom: 1rem; }
    .steps > div { flex: 1; text-align: center; font-size: 0.8rem; padding: 0.4rem; background: #eee; border-radius: 8px; color: #888; }
    .steps > div.actif { background: #b81f2e; color: #fff; font-weight: bold; }
    .card { background: #fff; border: 1px solid #e3e3e3; border-radius: 12px; padding: 1rem 1.25rem; margin: 0.75rem 0; }
    h2, h3 { margin: 0 0 0.75rem; }
    .meta { font-size: 0.85rem; color: #777; }
    .meta.drunk { background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 0.6rem; color: #92400e; }
    input { flex: 1; padding: 0.6rem; border: 1px solid #ccc; border-radius: 8px; font-size: 1rem; }
    .ajout { display: flex; gap: 0.5rem; margin-bottom: 0.75rem; }
    button { background: #eee; border: none; border-radius: 8px; padding: 0.5rem 0.9rem; cursor: pointer; font-size: 0.9rem; }
    button.primary { background: #b81f2e; color: #fff; }
    button.primary:disabled { background: #ccc; cursor: not-allowed; }
    button.danger { background: #fdecea; color: #b81f2e; }
    .gros { width: 100%; font-size: 1.05rem; padding: 0.8rem; }
    .joueur { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0; border-bottom: 1px solid #f0f0f0; }
    .num { background: #b81f2e; color: #fff; width: 1.6rem; height: 1.6rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; flex-shrink: 0; }
    .nom { flex: 1; }
    input.nom { flex: 1; padding: 0.3rem; font-size: 1rem; border: none !important; border-bottom: 1px dashed #b8a06a !important; background: transparent !important; }
    input.nom:focus { outline: none; background: #fff !important; border-bottom: 1px solid #a8873f !important; }
    .edit-nom { background: none; border: none; font-size: 1rem; cursor: pointer; padding: 0.2rem; vertical-align: middle; }
    .fleches button { padding: 0.2rem 0.5rem; margin-left: 0.2rem; }
    .comp { display: flex; gap: 1rem; flex-wrap: wrap; font-weight: bold; }
    .role { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.6rem; border: 2px solid #eee; border-radius: 8px; margin-bottom: 0.4rem; cursor: pointer; }
    .role > div { flex: 1; }
    .role-icon { width: 2.4rem; height: 2.4rem; border-radius: 50%; flex-shrink: 0; background: #fff; box-shadow: 0 0 0 3px #6b7280; }
    .ring-townsfolk { box-shadow: 0 0 0 3px #2563eb; }
    .ring-outsider { box-shadow: 0 0 0 3px #0d9488; }
    .ring-minion { box-shadow: 0 0 0 3px #dc2626; }
    .ring-demon { box-shadow: 0 0 0 3px #7f1d1d; }
    .role.sel { border-color: #b81f2e; background: #fff5f5; }
    .role.off { opacity: 0.35; cursor: not-allowed; }
    .role.petit .ability { font-size: 0.78rem; }
    .role.recap { cursor: default; border-color: #d8c39a; }
    .ability { font-size: 0.82rem; color: #666; }
    .compte { font-size: 0.75rem; color: #999; font-weight: normal; }
    .check { color: #b81f2e; font-weight: bold; }
    .bluffs { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
    .bluff { background: #b81f2e; color: #fff; padding: 0.3rem 0.7rem; border-radius: 999px; font-size: 0.85rem; }
    .bluff button { background: none; color: #fff; padding: 0; font-size: 0.75rem; }
    .nav { display: flex; justify-content: space-between; margin: 1rem 0; }
  `]
})
export class SetupComponent {
  editionNom = false;
  teams = [
    { id: 'townsfolk', label: '🧑‍🌾 Villageois' },
    { id: 'outsider', label: '🧩 Extérieurs' },
    { id: 'minion', label: '😈 Serviteurs' },
    { id: 'demon', label: '🩸 Démon' },
  ];

  constructor(public svc: GameService) {}

  g() { return this.svc.current()!; }
  joueurs() { return [...this.g().players].sort((a, b) => a.seat - b.seat); }
  comp() { return COMPOSITION[this.g().players.length]; }
  rolesOf(team: string) { return TB_ROLES.filter(r => r.team === team); }
  bonsRoles() { return TB_ROLES.filter(r => r.team === 'townsfolk' || r.team === 'outsider'); }
  estSelectionne(id: string) { return this.g().roleIds.includes(id); }
  rolesSelectionnes(team: string) { return TB_ROLES.filter(r => r.team === team && this.estSelectionne(r.id)); }

  nomRole(id: string): string { return ROLE_MAP[id]?.name ?? '?'; }
  estBluff(id: string) { return this.g().bluffs.includes(id); }

  nbSelectionnes(team: string) {
    return this.g().roleIds.filter(r => ROLE_MAP[r].team === team).length;
  }

  maxEquipe(team: string): number {
    const comp = this.comp();
    if (!comp) { return this.g().players.length; }
    const extra = this.g().roleIds.includes('drunk') ? 1 : 0;
    return team === 'townsfolk' ? comp.townsfolk + extra
      : team === 'outsider' ? comp.outsiders
      : team === 'minion' ? comp.minions : comp.demon;
  }

  equipePleine(team: string): boolean {
    return this.nbSelectionnes(team) >= this.maxEquipe(team);
  }

  clickRole(roleId: string, label: string): void {
    if (!this.svc.toggleRole(roleId)) {
      alert(`L'équipe « ${label} » est complète pour ${this.g().players.length} joueurs.
Désélectionne un rôle de cette équipe d'abord, ou ajoute des joueurs.

Rappel : la composition dépend du nombre de joueurs (ex : 5 ou 7 joueurs = 0 Extérieur en Trouble Brewing).`);
    }
  }

  ajouter(input: HTMLInputElement): void {
    if (input.value.trim()) {
      this.svc.addPlayer(input.value);
    }
  }

  terminerSetup(): void {
    if (this.g().bluffs.length === 3) {
      this.svc.goAssign();
    } else {
      alert('Choisis exactement 3 bluffs pour le Démon.');
    }
  }

  get ROLE_MAP() { return ROLE_MAP; }
  get TEAM_LABEL() { return TEAM_LABEL; }
}
