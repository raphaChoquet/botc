import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './game.service';
import { ROLE_MAP } from './data/roles';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page">
      <h1>🩸 Blood on the Clocktower</h1>
      <p class="sous-titre">Scénario <strong>Trouble Brewing</strong> — aide de jeu du Storyteller</p>

      <div class="card">
        <h2>🆕 Nouvelle partie</h2>
        <input
          [(value)]="newName"
          (input)="newName = $any($event.target).value"
          placeholder="Nom de la partie (ex : Soirée du samedi)"
        />
        <button class="primary" (click)="creer()">Créer la partie</button>
      </div>

      <h2 *ngIf="svc.games().length">📂 Mes parties</h2>
      <div class="card" *ngFor="let g of svc.games()">
        <div class="game-row">
          <div>
            <strong>{{ g.name }}</strong>
            <div class="meta">
              {{ g.players.length }} joueurs ·
              <span [ngClass]="'st-' + g.status">{{ statusLabel(g.status) }}</span>
              <span *ngIf="g.status === 'over'"> — {{ g.winner === 'good' ? 'Victoire du Bien 🎉' : 'Victoire du Mal 😈' }}</span>
            </div>
            <div class="meta" *ngIf="g.players.length">
              {{ rolesSummary(g) }}
            </div>
          </div>
          <div class="actions">
            <button (click)="svc.open(g.id)">Ouvrir</button>
            <button class="ghost" (click)="svc.duplicate(g.id)">Dupliquer</button>
            <button class="danger" (click)="supprimer(g)">🗑</button>
          </div>
        </div>
      </div>
      <p class="vide" *ngIf="!svc.games().length">Aucune partie enregistrée pour le moment.</p>
      <p class="astuce">💾 Les parties sont sauvegardées automatiquement sur cet appareil (localStorage).</p>
    </div>
  `,
  styles: [`
    .page { max-width: 640px; margin: 0 auto; padding: 1rem; }
    h1 { margin: 1rem 0 0; }
    .sous-titre { margin: 0.25rem 0 1.5rem; color: #666; }
    .card { background: #fff; border: 1px solid #e3e3e3; border-radius: 12px; padding: 1rem 1.25rem; margin: 0.75rem 0; }
    input { width: 100%; padding: 0.6rem; border: 1px solid #ccc; border-radius: 8px; margin-bottom: 0.5rem; font-size: 1rem; }
    button { background: #eee; border: none; border-radius: 8px; padding: 0.5rem 0.9rem; cursor: pointer; font-size: 0.9rem; }
    button.primary { background: #b81f2e; color: #fff; width: 100%; font-size: 1rem; }
    button.danger { background: #fdecea; color: #b81f2e; }
    button.ghost { background: transparent; border: 1px solid #ccc; }
    .game-row { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .meta { font-size: 0.85rem; color: #777; margin-top: 0.25rem; }
    .actions { display: flex; gap: 0.4rem; flex-shrink: 0; }
    .st-setup { color: #777; } .st-assign { color: #d97706; }
    .st-playing { color: #2563eb; } .st-over { color: #16a34a; }
    .vide { color: #999; text-align: center; }
    .astuce { font-size: 0.85rem; color: #999; text-align: center; margin-top: 2rem; }
  `]
})
export class HomeComponent {
  newName = '';

  constructor(public svc: GameService) {}

  creer(): void {
    this.svc.newGame(this.newName);
    this.newName = '';
  }

  supprimer(g: { id: string; name: string }): void {
    if (confirm(`Supprimer « ${g.name} » ?`)) {
      this.svc.delete(g.id);
    }
  }

  statusLabel(s: string): string {
    return { setup: 'préparation', assign: 'à lancer', playing: 'en cours', over: 'terminée' }[s] ?? s;
  }

  rolesSummary(g: { players: { roleId: string | null }[] }): string {
    const names = g.players.filter(p => p.roleId).map(p => ROLE_MAP[p.roleId!]?.name);
    return names.length ? names.join(', ') : 'rôles non définis';
  }
}
