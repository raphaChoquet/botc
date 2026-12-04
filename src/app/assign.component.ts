import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GameService } from './game.service';
import { ROLE_MAP, TEAM_LABEL } from './data/roles';

@Component({
  selector: 'app-assign',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <button class="retour" (click)="svc.backToSetup()">← Préparation</button>
      <h1>🎲 Lancement — {{ g().name }}</h1>

      <div class="card">
        <p class="meta">
          Pour chaque joueur : indique la <strong>position</strong> à table (déjà ordonnée à l'étape 1),
          le <strong>rôle pioché</strong>, et les subtilités :
          <strong>Ivre</strong> (capacité ratée, ne le sait pas),
          <strong>Fausse piste</strong> (faux OUI pour la Voyante).
        </p>
        <p class="meta" *ngIf="g().bluffs.length">
          🎭 Bluffs du Démon : {{ bluffs() }}
        </p>
        <p class="meta drunk" *ngIf="drunkEnJeu()">
          🍺 Le Drunk est en jeu : attribue le <strong>Villageois supplémentaire</strong> au joueur
          qui a le Drunk, et coche son marqueur <strong>« Ivre »</strong>. Il croira être ce Villageois,
          mais sa capacité ne fonctionne pas.
        </p>
      </div>

      <div class="card" *ngFor="let p of joueurs()">
        <div class="ligne">
          <span class="num">{{ p.seat }}</span>
          <img *ngIf="p.roleId" [ngClass]="'role-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
          <strong class="nom">{{ p.name }}</strong>
          <span class="fleches">
            <button (click)="svc.movePlayer(p.id, -1)" title="Monter">▲</button>
            <button (click)="svc.movePlayer(p.id, 1)" title="Descendre">▼</button>
          </span>
          <span class="equipe" *ngIf="p.roleId" [class]="ROLE_MAP[p.roleId].team">{{ TEAM_LABEL[ROLE_MAP[p.roleId].team] }}</span>
        </div>
        <select [ngModel]="p.roleId" (ngModelChange)="svc.assignRole(p.id, $event)">
          <option [ngValue]="null" disabled>— Rôle pioché —</option>
          <option *ngFor="let r of rolesDisponibles(p)" [ngValue]="r.id">
            {{ r.name }} ({{ TEAM_LABEL[r.team] }})
          </option>
        </select>
        <div class="toggles">
          <button *ngIf="drunkEnJeu() && estVillageois(p)"
                  [class.on]="p.drunk" (click)="svc.togglePlayerFlag(p.id, 'drunk')">🍺 Ivre</button>
          <button *ngIf="voyanteEnJeu() && estBon(p)"
                  [class.on]="p.decoy" (click)="svc.togglePlayerFlag(p.id, 'decoy')">🧭 Fausse piste</button>
        </div>
      </div>

      <button class="primary gros" [disabled]="!pret()" (click)="demarrer()">
        🌙 Démarrer la première nuit
      </button>
      <p class="meta centre" *ngIf="!pret()">{{ messageBlocage() }}</p>
    </div>
  `,
  styles: [`
    .page { max-width: 640px; margin: 0 auto; padding: 1rem; }
    .retour { background: none; border: none; color: #b81f2e; cursor: pointer; padding: 0; font-size: 1rem; }
    h1 { margin: 0.5rem 0 1rem; font-size: 1.4rem; }
    .card { background: #fff; border: 1px solid #e3e3e3; border-radius: 12px; padding: 1rem 1.25rem; margin: 0.75rem 0; }
    .meta { font-size: 0.85rem; color: #777; }
    .meta.drunk { background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 0.6rem; color: #92400e; }
    .centre { text-align: center; }
    .ligne { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
    .num { background: #b81f2e; color: #fff; width: 1.6rem; height: 1.6rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; flex-shrink: 0; }
    .nom { flex: 1; }
    .role-icon { width: 2.2rem; height: 2.2rem; border-radius: 50%; flex-shrink: 0; background: #fff; box-shadow: 0 0 0 3px #6b7280; }
    .ring-townsfolk { box-shadow: 0 0 0 3px #2563eb; }
    .ring-outsider { box-shadow: 0 0 0 3px #0d9488; }
    .ring-minion { box-shadow: 0 0 0 3px #dc2626; }
    .ring-demon { box-shadow: 0 0 0 3px #7f1d1d; }
    .fleches button { padding: 0.2rem 0.5rem; margin-left: 0.15rem; background: #f3f4f6; }
    .equipe { font-size: 0.75rem; padding: 0.15rem 0.6rem; border-radius: 999px; }
    .equipe.townsfolk { background: #e0f2fe; color: #075985; }
    .equipe.outsider { background: #fef9c3; color: #854d0e; }
    .equipe.minion { background: #fee2e2; color: #b91c1c; }
    .equipe.demon { background: #1f2937; color: #f87171; }
    select { width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 8px; font-size: 1rem; margin-bottom: 0.5rem; }
    .toggles { display: flex; gap: 0.5rem; }
    .toggles button { flex: 1; background: #f3f4f6; border: 2px solid #e5e7eb; border-radius: 8px; padding: 0.4rem; cursor: pointer; font-size: 0.85rem; color: #666; }
    .toggles button.on { border-color: #d97706; background: #fffbeb; color: #b45309; font-weight: bold; }
    button.primary { background: #b81f2e; color: #fff; }
    button.primary:disabled { background: #ccc; cursor: not-allowed; }
    .gros { width: 100%; font-size: 1.05rem; padding: 0.8rem; }
  `]
})
export class AssignComponent {
  constructor(public svc: GameService) {}

  g() { return this.svc.current()!; }
  joueurs() { return [...this.g().players].sort((a, b) => a.seat - b.seat); }
  pret(): boolean { return this.g().players.every(p => !!p.roleId) && this.drunkOk() && this.decoyOk(); }
  bluffs(): string { return this.g().bluffs.map(b => ROLE_MAP[b]?.name).join(', '); }

  rolesDisponibles(p: { id: string; roleId: string | null }) {
    // Rôles sélectionnés à l'étape 2, non pris par un autre joueur (+ le sien)
    // Le rôle Drunk n'est JAMAIS attribué : le joueur reçoit le Villageois apparent
    const pris = new Set(this.g().players.filter(x => x.id !== p.id && x.roleId).map(x => x.roleId));
    return this.g().roleIds
      .filter(r => r !== 'drunk' && !pris.has(r))
      .map(r => ROLE_MAP[r]);
  }

  drunkEnJeu(): boolean {
    return this.g().roleIds.includes('drunk');
  }

  voyanteEnJeu(): boolean {
    return this.g().roleIds.includes('fortuneteller');
  }

  /** Le Drunk se voit attribuer un jeton apparent de Villageois. */
  estVillageois(p: { roleId: string | null }): boolean {
    return !!p.roleId && ROLE_MAP[p.roleId].team === 'townsfolk';
  }

  /** La fausse piste de la Voyante doit être un joueur du camp du Bien. */
  estBon(p: { roleId: string | null }): boolean {
    return !!p.roleId && ['townsfolk', 'outsider'].includes(ROLE_MAP[p.roleId].team);
  }

  drunkOk(): boolean {
    // Si le Drunk est en jeu : exactement 1 joueur doit avoir "Ivre" coché
    return !this.drunkEnJeu() || this.g().players.filter(p => p.drunk).length === 1;
  }

  decoyOk(): boolean {
    // Si la Voyante est en jeu : exactement 1 fausse piste (un joueur du Bien)
    return !this.voyanteEnJeu() || this.g().players.filter(p => p.decoy).length === 1;
  }

  messageBlocage(): string {
    const sansRole = this.g().players.find(p => !p.roleId);
    if (sansRole) { return 'Tous les joueurs doivent avoir un rôle pioché.'; }
    if (!this.drunkOk()) { return '🍺 Coche « Ivre » sur le joueur qui a le Drunk (exactement un).'; }
    return '🧭 Coche « Fausse piste » sur exactement un joueur du Bien (pour la Voyante).';
  }

  demarrer(): void {
    if (confirm('Démarrer la partie ? La première nuit commence.')) {
      this.svc.startGame();
    }
  }

  get ROLE_MAP() { return ROLE_MAP; }
  get TEAM_LABEL() { return TEAM_LABEL; }
}
