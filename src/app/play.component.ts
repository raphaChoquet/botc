import { Component, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './game.service';
import { ROLE_MAP, TEAM_LABEL } from './data/roles';
import { Role } from './models';

interface NightStep {
  playerId: string;
  playerName: string;
  role: Role;
  text: string;
}

@Component({
  selector: 'app-play',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page">
      <div class="entete">
        <button class="retour" (click)="svc.backHome()">← Parties</button>
        <h1 *ngIf="g().phase === 'night'">🌙 Nuit {{ g().dayNumber }}</h1>
        <h1 *ngIf="g().phase === 'day'">☀️ Jour {{ g().dayNumber }}</h1>
        <h1 *ngIf="g().phase === 'vote'">⚖️ Vote du jour {{ g().dayNumber }}</h1>
        <h1 *ngIf="g().phase === 'finished'">🏁 Fin — {{ g().winner === 'good' ? 'Victoire du Bien 🎉' : 'Victoire du Mal 😈' }}</h1>
      </div>

      <!-- NUIT -->
      <ng-container *ngIf="g().phase === 'night'">
        <div class="card nuit" *ngIf="etape() as e">
          <div class="pour">Réveillez et déplacez :</div>
          <img class="step-icon" [ngClass]="'step-icon ring-' + e.role.team" [src]="'icons/' + e.role.id + '.webp'" [alt]="e.role.name">
          <div class="qui">{{ e.playerName }}</div>
          <div class="role-nom">{{ e.role.name }}</div>
          <div class="instruction">{{ e.text }}</div>

          <!-- Suicide de l'Imp : quel Serviteur devient le Démon ? -->
          <div class="mort" *ngIf="e.role.id === 'imp' && impSuicide">
            <div class="pour">Un Serviteur devient le nouvel Imp. Lequel ?</div>
            <div class="vote-grille">
              <button class="vote-carte" *ngFor="let m of serviteursVivants()" (click)="promouvoirImp(m)">
                <span class="vote-num">{{ m.seat }}</span>
                <img *ngIf="m.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[m.roleId!].team" [src]="'icons/' + m.roleId + '.webp'" [alt]="ROLE_MAP[m.roleId!].name">
                <span class="vote-nom">{{ m.name }}</span>
              </button>
            </div>
            <p class="note" *ngIf="serviteursVivants().length === 0">
              Aucun Serviteur vivant : le Mal perd (gère la fin de partie ci-dessous).
            </p>
            <button class="personne" *ngIf="serviteursVivants().length === 0" (click)="annulerSuicide()">← Retour au choix</button>
          </div>

          <!-- Info du Démon (1ère nuit) : bouton vers le splashscreen des bluffs -->
          <div class="splash" *ngIf="e.role.id === 'imp' && g().dayNumber === 1">
            <button class="primary gros" (click)="bluffsOuvert = true">🎭 Montrer ses 3 bluffs au Démon</button>
          </div>

          <!-- Sélecteur de mort pour l'Imp (à partir de la 2e nuit) -->
          <div class="mort" *ngIf="e.role.id === 'imp' && !impSuicide && !maireEnDetresse && g().dayNumber > 1">
            <div class="pour">Qui meurt cette nuit ? (le choix passe à l'étape suivante)</div>
            <div class="vote-grille">
              <button class="vote-carte" *ngFor="let p of vivants()" (click)="tuerImp(p)">
                <span class="vote-num">{{ p.seat }}</span>
                <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
                <span class="vote-nom">{{ p.name }}</span>
              </button>
            </div>
            <button class="gros" (click)="tuerImp(null)">Personne ne meurt</button>
          </div>

          <!-- Le Maire meurt la nuit (5+ vivants) : un autre joueur peut mourir à sa place -->
          <div class="mort" *ngIf="e.role.id === 'imp' && maireEnDetresse && g().dayNumber > 1">
            <div class="pour">Le Maire ({{ maireEnDetresse.name }}) peut faire mourir un autre joueur à sa place. Qui meurt ?</div>
            <div class="vote-grille">
              <button class="vote-carte" *ngFor="let p of remplacementsMaire()" (click)="mourirPourMaire(p)">
                <span class="vote-num">{{ p.seat }}</span>
                <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
                <span class="vote-nom">{{ p.name }}</span>
              </button>
            </div>
            <button class="gros" (click)="maireMeurtQuandMeme()">Le Maire meurt</button>
          </div>

          <!-- Spy : accès au Grimoire en vue publique -->
          <div class="splash" *ngIf="estSpy()">
            <button class="gros" (click)="grimoirePublic = true">👁️ Afficher le Grimoire (sans états)</button>
          </div>

          <div class="progres">{{ g().nightStep + 1 }} / {{ etapes().length }}</div>
          <div class="note" *ngIf="messageNuit">{{ messageNuit }}</div>
        </div>

        <div class="card vide-nuit" *ngIf="etapes().length === 0">
          <p>Aucune action de nuit pour ce tour. Passe directement au jour.</p>
        </div>

        <!-- Sélecteur de cible pour le Poisoner -->
        <div class="mort" *ngIf="estPoisoner()">
          <div class="pour">Qui l'Empoisonneur empoisonne-t-il ? (la cible aura une fausse info / capacité inefficace, visible ☠️ dans le Grimoire)</div>
          <div class="vote-grille">
            <button class="vote-carte" *ngFor="let p of vivants()" (click)="empoisonnerCible(p)">
              <span class="vote-num">{{ p.seat }}</span>
              <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
              <span class="vote-nom">{{ p.name }}</span>
            </button>
          </div>
          <button class="gros" (click)="empoisonnerCible(null)">Personne n'est empoisonné</button>
        </div>

        <!-- Sélecteur de cible pour le Monk -->
        <div class="mort" *ngIf="estMonk()">
          <div class="pour">Qui le Moine protège-t-il cette nuit ? (🛡️ dans le Grimoire, immunise contre l'Imp)</div>
          <div class="vote-grille">
            <button class="vote-carte" *ngFor="let p of ciblesMonk()" (click)="protegerCible(p)">
              <span class="vote-num">{{ p.seat }}</span>
              <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
              <span class="vote-nom">{{ p.name }}</span>
            </button>
          </div>
          <button class="gros" (click)="protegerCible(null)">Personne n'est protégé</button>
        </div>

        <button class="primary gros" *ngIf="!estPoisoner() && !estMonk()" (click)="suivant()">
          {{ dernier() ? '☀️ Fin de la nuit, place au jour' : '✓ Action réalisée → Suivant' }}
        </button>
      </ng-container>

      <!-- JOUR -->
      <ng-container *ngIf="g().phase === 'day'">
        <div class="card">
          <p class="meta">Discussions libres : chacun peut s'isoler pour des conversations privées,
          mais gardez un œil sur l'horloge ! Le minuteur n'est qu'un repère, tu peux le mettre en pause.</p>
          <div class="timer" [class.alerte]="reste() <= 60 && enCours">
            {{ minutes() }}:{{ secondes() }}
          </div>
          <div class="timer-btns">
            <button class="primary" (click)="toggleTimer()">{{ enCours ? '⏸ Pause' : '▶ Démarrer' }}</button>
            <button (click)="resetTimer()">↺ Réinitialiser</button>
          </div>
          <div class="duree">
            <span>Durée :</span>
            <button [class.on]="dureeMin === 5" (click)="setDuree(5)">5 min</button>
            <button [class.on]="dureeMin === 10" (click)="setDuree(10)">10 min</button>
          </div>
        </div>
        <button class="primary gros" (click)="svc.startVote()">⚖️ Passer au vote</button>
      </ng-container>

      <!-- VOTE -->
      <ng-container *ngIf="g().phase === 'vote'">
        <div class="card">
          <p class="meta">Nominations puis vote à main levée. Sélectionne le joueur exécuté,
          ou « personne » si le vote échoue / personne n'est nommé. Le choix enchaîne directement sur la nuit suivante.</p>
          <div class="vote-grille">
            <button class="vote-carte" *ngFor="let p of vivants()" (click)="executer(p)">
              <span class="vote-num">{{ p.seat }}</span>
              <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
              <span class="vote-nom">{{ p.name }}</span>
            </button>
          </div>
          <button class="gros" (click)="executer(null)">Personne n'est exécuté</button>
        </div>
      </ng-container>

      <!-- FIN -->
      <ng-container *ngIf="g().phase === 'finished'">
        <div class="card fin-ecran">
          <div class="fin-emoji">{{ g().winner === 'good' ? '🎉' : '😈' }}</div>
          <h2 class="fin-titre">{{ g().winner === 'good' ? 'Le Bien l’emporte !' : 'Le Mal triomphe !' }}</h2>
          <p class="fin-message">{{ dernierLog() }}</p>
        </div>
        <button class="gros" (click)="svc.backHome()">← Retour aux parties</button>
        <details class="grimoire fin-historique">
          <summary>📜 Historique complet</summary>
          <div class="card">
            <p class="meta" *ngFor="let l of journal().slice().reverse()">{{ l }}</p>
          </div>
        </details>
      </ng-container>

      <!-- GRIMOIRE (bouton, toutes les phases actives) -->
      <ng-container *ngIf="g().phase === 'night' || g().phase === 'day' || g().phase === 'vote'">
        <button class="gros grimoire-btn" (click)="grimoireOuvert = true">
          📖 Grimoire — {{ vivants().length }} vivants / {{ g().players.length }}
        </button>
      </ng-container>

      <!-- GRIMOIRE : vue plein écran en cercle -->
      <div class="overlay" *ngIf="grimoireOuvert || grimoirePublic">
        <div class="overlay-tete">
          <h2>{{ grimoirePublic ? '👁️ Grimoire (vue publique)' : '📖 Grimoire' }}</h2>
          <button class="fermer" (click)="grimoireOuvert = false; grimoirePublic = false">✕ Fermer</button>
        </div>
        <div class="cercle-wrap">
          <div class="table-ronde">🩸<div class="table-info">{{ vivants().length }} vivants</div></div>
          <div class="joueur-cercle" *ngFor="let p of joueurs(); let i = index"
               [ngStyle]="grPos(i, g().players.length)">
            <img class="cercle-icon" *ngIf="p.roleId" [src]="'icons/' + p.roleId + '.webp'"
                 [alt]="ROLE_MAP[p.roleId!].name"
                 [ngClass]="['cercle-icon', 'ring-' + ROLE_MAP[p.roleId!].team, !p.alive ? 'mort-icon' : '']">
            <div class="cercle-nom">{{ p.name }}</div>
            <div class="cercle-role">{{ p.roleId ? ROLE_MAP[p.roleId]?.name : '?' }}</div>
            <div class="cercle-badges" *ngIf="!grimoirePublic">
              <span *ngIf="p.drunk">🍺</span>
              <span *ngIf="p.decoy">🧭</span>
              <span *ngIf="p.poisoned" title="Empoisonné">🧪</span>
              <span *ngIf="p.shielded && svc.monkProtegeReellement()" title="Protégé par le Moine">🛡️</span>
              <span *ngIf="p.shielded && !svc.monkProtegeReellement()" title="Protection factice (Monk ivre ou empoisonné)">🛡️⚠️</span>
              <span *ngIf="!p.alive" title="Mort">💀</span>
            </div>
            <div class="cercle-badges" *ngIf="grimoirePublic">
              <span *ngIf="p.drunk">🍺</span>
              <span *ngIf="p.poisoned" title="Empoisonné">🧪</span>
              <span *ngIf="p.shielded" title="Protégé par le Moine">🛡️</span>
              <span *ngIf="!p.alive" title="Mort">💀</span>
            </div>
            <div class="cercle-actions" *ngIf="!grimoirePublic">
              <button (click)="svc.togglePlayerFlag(p.id, 'drunk')" title="Ivre / sobre">🍺</button>
              <button (click)="svc.togglePlayerFlag(p.id, 'decoy')" title="Fausse piste (Voyante)">🧭</button>
              <button (click)="svc.togglePoisoned(p.id)" title="Empoisonné">🧪</button>
              <button (click)="p.alive ? svc.killPlayer(p.id) : svc.revivePlayer(p.id)"
                      title="{{ p.alive ? 'Tuer' : 'Ressusciter' }}">{{ p.alive ? '💀' : '❤️' }}</button>
            </div>
          </div>
        </div>
        <!-- Rappel des bluffs du Démon (vue MJ uniquement, même style que le splashscreen) -->
        <div class="bluffs-rappel" *ngIf="!grimoirePublic">
          <div class="bluffs-rappel-titre">🎭 Bluffs du Démon (personnages pas en jeu) :</div>
          <div class="splash-bluffs">
            <div class="bluff-carte" *ngFor="let b of bluffsDetail()">
              <img class="bluff-icon" [ngClass]="'ring-' + b.team" [src]="'icons/' + b.id + '.webp'" [alt]="b.name">
              <div class="bluff-nom">{{ b.name }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- POUVOIRS DE JOURNÉE (Virgin, Slayer) -->
      <ng-container *ngIf="g().phase === 'day' || g().phase === 'vote'">
        <details class="grimoire pouvoirs" *ngIf="slayerDispo() || virginDispo()">
          <summary>⚡ Pouvoirs de journée</summary>
          <div class="card">
            <div *ngIf="slayerDispo()">
              <p class="meta"><img class="gr-icon" src="icons/slayer.webp" alt="Tueur"> 🎯 <strong>Tueur</strong> — tire publiquement sur un joueur (une fois par partie) :</p>
              <div class="vote-grille">
                <button class="vote-carte" *ngFor="let p of vivants()" (click)="tirSlayer(p)">
                  <span class="vote-num">{{ p.seat }}</span>
                  <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
                  <span class="vote-nom">{{ p.name }}</span>
                </button>
              </div>
            </div>
            <div *ngIf="virginDispo()">
              <p class="meta"><img class="gr-icon" src="icons/virgin.webp" alt="Vierge"> 👑 <strong>Vierge</strong> — elle vient d'être nominée par (si Villageois : exécuté immédiatement) :</p>
              <div class="vote-grille">
                <button class="vote-carte" *ngFor="let p of vivants()" (click)="virginNominee(p)">
                  <span class="vote-num">{{ p.seat }}</span>
                  <img *ngIf="p.roleId" [ngClass]="'vote-icon ring-' + ROLE_MAP[p.roleId!].team" [src]="'icons/' + p.roleId + '.webp'" [alt]="ROLE_MAP[p.roleId!].name">
                  <span class="vote-nom">{{ p.name }}</span>
                </button>
              </div>
            </div>
            <p class="note-jour" *ngIf="messagePouvoir">{{ messagePouvoir }}</p>
          </div>
        </details>
      </ng-container>

      <!-- Popin de validation d'une fin de partie détectée -->
      <div class="popin-fond" *ngIf="svc.pendingFin()">
        <div class="popin">
          <h3>🏁 Fin de partie détectée</h3>
          <p class="popin-texte">{{ svc.pendingFin()?.message }}</p>
          <div class="popin-actions">
            <button class="primary" (click)="svc.confirmerFin()">✓ Oui, terminer la partie</button>
            <button (click)="svc.annulerFin()">Annuler et continuer</button>
          </div>
        </div>
      </div>

      <!-- SPLASHSCREEN : bluffs du Démon (1ère nuit) -->
      <div class="overlay" *ngIf="bluffsOuvert">
        <div class="splash-centre">
          <h2 class="splash-titre">🎭 Bluffs du Démon</h2>
          <div class="splash-bluffs">
            <div class="bluff-carte" *ngFor="let b of bluffsDetail()">
              <img class="bluff-icon" [ngClass]="'ring-' + b.team" [src]="'icons/' + b.id + '.webp'" [alt]="b.name">
              <div class="bluff-nom">{{ b.name }}</div>
            </div>
          </div>
          <button class="bluff-retour" (click)="bluffsOuvert = false">← Retour</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page { max-width: 640px; margin: 0 auto; padding: 1rem; }
    .entete { display: flex; align-items: center; gap: 1rem; }
    .entete h1 { margin: 0.5rem 0 1rem; font-size: 1.4rem; flex: 1; }
    .retour { background: none; border: none; color: #b81f2e; cursor: pointer; padding: 0; font-size: 0.95rem; }
    .card { background: #fff; border: 1px solid #e3e3e3; border-radius: 12px; padding: 1.25rem; margin: 0.75rem 0; }
    .meta { font-size: 0.85rem; color: #777; }
    .nuit { background: #1f2937; color: #f9fafb; border: none; text-align: center; }
    .pour { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.1em; color: #9ca3af; }
    .qui { font-size: 2rem; font-weight: bold; margin: 0.3rem 0; }
    .role-nom { color: #f87171; font-weight: bold; margin-bottom: 0.75rem; }
    .instruction { font-size: 1rem; line-height: 1.5; background: #374151; border-radius: 8px; padding: 0.75rem; white-space: pre-line; }
    .mort { margin-top: 1rem; }
    .mort .pour { margin-bottom: 0.5rem; }
    .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
    .grille button { padding: 0.5rem; border: none; border-radius: 8px; background: #4b5563; color: #fff; cursor: pointer; }
    .grille button.personne { background: #10b981; grid-column: 1 / -1; }
    .progres { margin-top: 1rem; font-size: 0.85rem; color: #9ca3af; }
    .note { font-size: 0.85rem; color: #fbbf24; margin-top: 0.5rem; }
    .grimoire-btn { background: linear-gradient(180deg, #5a2d1f, #38180e) !important; color: #f0dfb8 !important; border-color: #a8873f !important; font-weight: bold; margin-top: 0.75rem !important; }
    .grimoire.pouvoirs > summary { background: linear-gradient(180deg, #5a2d1f, #38180e); color: #f0dfb8; border: 1px solid #a8873f; border-radius: 10px; }
    .overlay { position: fixed; inset: 0; background: #14161a; color: #f9fafb; z-index: 50; overflow: auto; padding-bottom: 2rem; }
    .overlay-tete { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; position: sticky; top: 0; background: #14161a; }
    .overlay-tete h2 { margin: 0; font-size: 1.1rem; }
    .fermer { background: #b81f2e; color: #fff; border: none; border-radius: 8px; padding: 0.4rem 0.9rem; cursor: pointer; }
    .cercle-wrap { position: relative; width: min(92vmin, 560px); aspect-ratio: 1; margin: 0 auto; }
    .table-ronde { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: 3rem; text-align: center; }
    .table-info { font-size: 0.75rem; color: #9ca3af; }
    .joueur-cercle { position: absolute; transform: translate(-50%, -50%); width: 6rem; text-align: center; font-size: 0.78rem; }
    .cercle-icon { width: 3.2rem; height: 3.2rem; border-radius: 50%; box-shadow: 0 0 0 3px #6b7280; background: #374151; }
    .ring-townsfolk { box-shadow: 0 0 0 3px #2563eb; }
    .ring-outsider { box-shadow: 0 0 0 3px #0d9488; }
    .ring-minion { box-shadow: 0 0 0 3px #dc2626; }
    .ring-demon { box-shadow: 0 0 0 3px #7f1d1d; }
    .mort-icon { filter: grayscale(1) brightness(0.5); }
    .cercle-nom { font-weight: bold; margin-top: 0.2rem; }
    .cercle-role { color: #f87171; font-size: 0.72rem; }
    .cercle-badges { font-size: 0.7rem; min-height: 1rem; }
    .cercle-actions button { background: #374151; color: #fff; border: none; border-radius: 6px; padding: 0.15rem 0.4rem; cursor: pointer; margin: 0 0.1rem; }
    .splash { margin-top: 0.75rem; padding-top: 0.75rem; border-top: 2px dashed #e5e7eb; }
    .bluff-ability { font-size: 0.7rem; color: #6b7280; padding: 0 0.2rem 0.2rem; display: block; }
    .serviteurs { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.25rem 0 0.5rem; }
    .serviteur { display: inline-flex; align-items: center; gap: 0.25rem; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 0.25rem 0.5rem; font-size: 0.8rem; color: #222; }
    .splash-centre { max-width: 40rem; margin: 0 auto; padding: 1rem; }
    .splash-titre { text-align: center; margin: 0.5rem 0 1.5rem; }
    .bluff-retour { width: 100%; background: #fff; color: #222; border: 1px solid #ddd; border-radius: 10px; padding: 0.8rem; cursor: pointer; font-size: 1.05rem; font-weight: bold; margin-top: 2rem; }
    .splash-consigne { margin: 1rem 0 0.5rem; }
    .splash-bluffs { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .bluff-carte { background: #1f2937; border: 1px solid #374151; border-radius: 14px; padding: 1rem 0.75rem; text-align: center; }
    .bluff-icon { width: 4.5rem; height: 4.5rem; border-radius: 50%; background: #111827; box-shadow: 0 0 0 3px #6b7280; }
    .bluff-nom { font-weight: bold; margin-top: 0.5rem; font-size: 1.05rem; }
    .bluff-texte { font-size: 0.78rem; color: #d1d5db; margin-top: 0.35rem; }
    .splash-ok { margin-top: 1.5rem; }
    .splash-actions { display: flex; gap: 0.75rem; margin-top: 1.5rem; }
    .splash-actions .retour { flex: 1; background: #374151; color: #fff; border: none; border-radius: 10px; padding: 0.8rem; cursor: pointer; font-size: 1rem; }
    .splash-actions .splash-ok { margin-top: 0; flex: 2; }
    .mini-icon { width: 1.3rem; height: 1.3rem; border-radius: 50%; }
    .fin-ecran { text-align: center; padding: 2rem 1rem; }
    .fin-emoji { font-size: 4rem; line-height: 1; margin-bottom: 0.5rem; }
    .fin-titre { font-size: 2rem; margin: 0 0 0.75rem; }
    .fin-message { font-size: 1.1rem; color: #374151; margin: 0; }
    .fin-historique { margin-top: 1rem; }
    .popin-fond { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.55); z-index: 90; display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .popin { background: #fff; border-radius: 16px; padding: 1.25rem 1.5rem; max-width: 22rem; width: 100%; text-align: center; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3); }
    .popin h3 { margin: 0 0 0.5rem; }
    .popin-texte { font-size: 0.95rem; color: #374151; margin: 0 0 1rem; }
    .popin-actions { display: flex; flex-direction: column; gap: 0.5rem; }
    .popin-actions button { border: 1px solid #ddd; background: #fff; border-radius: 10px; padding: 0.6rem; cursor: pointer; font-size: 0.95rem; }
    .popin-actions .primary { background: #b81f2e; color: #fff; border: none; font-weight: bold; }
    .bluffs-rappel { max-width: 40rem; margin: 1.5rem auto 0; padding: 0.75rem 1rem; background: #1f2937; border: 1px dashed #4b5563; border-radius: 12px; }
    .bluffs-rappel-titre { font-size: 0.85rem; color: #d1d5db; margin-bottom: 0.75rem; }
    .grille.claire button { background: #eee; color: #222; }
    .note-jour { font-size: 0.9rem; color: #b81f2e; margin-top: 0.75rem; font-weight: bold; }
    button.primary { background: #b81f2e; color: #fff; }
    .gros { width: 100%; font-size: 1.05rem; padding: 0.8rem; border: none; border-radius: 10px; cursor: pointer; background: #eee; margin-bottom: 0.75rem; }
    .timer { font-size: 4rem; font-weight: bold; text-align: center; font-variant-numeric: tabular-nums; margin: 0.5rem 0; }
    .timer.alerte { color: #b81f2e; animation: pulse 1s infinite; }
    @keyframes pulse { 50% { opacity: 0.5; } }
    .timer-btns, .duree { display: flex; gap: 0.5rem; justify-content: center; margin: 0.5rem 0; }
    .timer-btns button, .duree button { border: none; border-radius: 8px; padding: 0.5rem 1rem; cursor: pointer; background: #eee; }
    .duree { align-items: center; }
    .duree button.on { background: #b81f2e; color: #fff; }
    .vote.sel { background: #b81f2e !important; }
    .vote-icon { width: 3rem; height: 3rem; border-radius: 50%; display: block; margin: 0.5rem auto 0.35rem; background: #fff; }
    .vote-grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr)); gap: 0.5rem; margin: 0.75rem 0; }
    .vote-carte { position: relative; display: flex; flex-direction: column; align-items: center; background: #f9fafb; color: #222; border: 2px solid #e5e7eb; border-radius: 12px; padding: 0.4rem 0.3rem 0.6rem; cursor: pointer; font-size: 0.85rem; }
    .vote-carte:hover { border-color: #b81f2e; background: #fef2f2; }
    .vote-num { position: absolute; top: 0.3rem; left: 0.4rem; font-size: 0.7rem; color: #9ca3af; }
    .vote-nom { font-weight: bold; word-break: break-word; text-align: center; }
    .grimoire { margin: 1rem 0; }
    .grimoire summary { cursor: pointer; font-weight: bold; padding: 0.5rem; }
    .grimoire.pouvoirs { border: 1px solid #e3e3e3; border-radius: 12px; background: #fff; }
    .grimoire.pouvoirs > summary { padding: 0.75rem 1rem; }
    .grimoire.pouvoirs .card { border: none; margin: 0; padding: 0 1rem 1rem; }
    .gr-joueur { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem; border-bottom: 1px solid #f0f0f0; font-size: 0.9rem; }
    .gr-joueur > span.mort-nom { flex: 1; }
    .gr-joueur > span:nth-of-type(1) { flex: 1; }
    .gr-icon { width: 1.8rem; height: 1.8rem; border-radius: 50%; flex-shrink: 0; }
    .step-icon { width: 5.5rem; height: 5.5rem; border-radius: 50%; margin: 0.5rem auto; display: block; background: #111827; box-shadow: 0 0 0 3px #6b7280; }
    .gr-joueur .mort { text-decoration: line-through; color: #999; }
    .gr-role { color: #b81f2e; font-size: 0.8rem; }
    .badges { font-size: 0.75rem; color: #666; }
    .gr-actions button { border: none; background: #f3f4f6; border-radius: 6px; padding: 0.15rem 0.4rem; cursor: pointer; margin-left: 0.2rem; }
    .fin { display: flex; gap: 0.75rem; margin: 1.5rem 0 2rem; }
    .fin button { flex: 1; border: 1px solid #ddd; background: #fff; border-radius: 10px; padding: 0.6rem; cursor: pointer; margin: 0 0.25rem; }
  `]
})
export class PlayComponent implements OnDestroy {
  private timerId: ReturnType<typeof setInterval> | null = null;
  private restant = 0;
  enCours = false;
  dureeMin = 10; // 10 min conseillé le premier jour, 5 ensuite

  constructor(public svc: GameService) {
    this.dureeMin = this.g().dayNumber <= 1 ? 10 : 5;
    this.restant = this.dureeMin * 60;
  }

  g() { return this.svc.current()!; }
  ngOnDestroy(): void { this.stopTimer(); }

  joueurs() { return [...this.g().players].sort((a, b) => a.seat - b.seat); }
  vivants() { return this.joueurs().filter(p => p.alive); }
  journal() { return this.g().log; }

  // ---- Nuit : étapes ----
  etapes(): NightStep[] {
    const g = this.g();
    const firstNight = g.dayNumber === 1;
    const steps = g.players
      .filter(p => p.roleId)
      .map(p => ({ p, role: ROLE_MAP[p.roleId!] }))
      .filter(({ p, role }) => {
        const actif = firstNight ? role.firstNight : role.otherNights;
        if (!actif) return false;
        // Le Ravenkeeper n'agit que s'il vient de mourir cette nuit (il est donc mort)
        if (role.id === 'ravenkeeper') return p.diedTonight;
        return p.alive;
      })
      .sort((a, b) => {
        const oa = firstNight ? (a.role.firstNightOrder ?? 999) : (a.role.otherNightOrder ?? 999);
        const ob = firstNight ? (b.role.firstNightOrder ?? 999) : (b.role.otherNightOrder ?? 999);
        return oa - ob;
      })
      .map(({ p, role }) => {
        const base = firstNight ? (role.firstNightText ?? role.ability) : (role.otherNightText ?? role.ability);
        const warn = p.drunk
          ? '\n\n⚠️ Ce joueur est IVRE : sa capacité ne fonctionne pas (info fausse ou ne pas le réveiller).'
          : p.poisoned
          ? '\n\n☠️ Ce joueur est EMPOISONNÉ : sa capacité ne fonctionne pas (donne-lui une info fausse).'
          : '';
        return {
          playerId: p.id,
          playerName: p.name,
          role,
          text: base + warn
        };
      });

    // 1ère nuit : étape "info du Mal" en premier, info du Démon en dernier
    if (firstNight) {
      return [...this.etapeInfoServiteurs(), ...steps, ...this.etapeInfoDemon()];
    }
    return steps;
  }

  // Étape d'ouverture de la 1ère nuit : les Serviteurs se découvrent et apprennent le Démon
  etapeInfoServiteurs(): NightStep[] {
    const g = this.g();
    const serviteurs = g.players.filter(p => p.alive && p.roleId && ROLE_MAP[p.roleId!].team === 'minion');
    if (serviteurs.length === 0) return [];
    const demon = g.players.find(p => p.alive && p.roleId && ROLE_MAP[p.roleId!].team === 'demon');
    const noms = serviteurs.map(p => p.name).join(', ');
    return [{
      playerId: serviteurs[0].id,
      playerName: 'Les Serviteurs (' + noms + ')',
      role: { ...ROLE_MAP['baron'], name: 'Info des Serviteurs' },
      text: demon
        ? `Réveille TOUS les Serviteurs vivants EN MÊME TEMPS (${noms}) : ils se découvrent entre eux, puis montre-leur le Démon (${demon.name}, jeton Imp). Rendors-les.`
        : `Réveille TOUS les Serviteurs vivants EN MÊME TEMPS (${noms}) : ils se découvrent entre eux, puis montre-leur le Démon. Rendors-les.`
    }];
  }

  // Étape de fin de 1ère nuit : présentation des bluffs au Démon
  etapeInfoDemon(): NightStep[] {
    const g = this.g();
    const demon = g.players.find(p => p.alive && p.roleId && ROLE_MAP[p.roleId!].team === 'demon');
    if (!demon) return [];
    return [{
      playerId: demon.id,
      playerName: demon.name,
      role: ROLE_MAP['imp'],
      text: 'Réveille le Démon : montre-lui ses 3 bluffs et indique-lui ses Serviteurs (sans leurs rôles), puis rendors-le.'
    }];
  }

  etape(): NightStep | null { return this.etapes()[this.g().nightStep] ?? null; }
  dernier(): boolean { return this.g().nightStep >= this.etapes().length - 1; }

  suivant(): void {
    this.impSuicide = false;
    this.impMort = null;
    this.maireEnDetresse = null;
    const total = this.etapes().length;
    // total 0 : aucune action -> nextNightStep(0) envoie directement au jour
    this.svc.nextNightStep(Math.max(total, 0));
  }

  rienNeMeurt(): void { /* Le Storyteller n'informe rien : passe simplement au suivant */ }

  empoisonnerCible(p: { id: string } | null): void {
    this.svc.empoisonner(p ? p.id : null);
    this.suivant(); // choix validé : étape suivante
  }

  tuerImp(p: { id: string; name: string; roleId: string | null } | null): void {
    this.messageNuit = '';
    // L'Imp ivre ou empoisonné n'a pas de pouvoir : son attaque échoue,
    // personne ne meurt et le star pass ne fonctionne pas (même sur lui-même).
    const imp = this.g().players.find(x => x.roleId === 'imp' && x.alive);
    if (imp && (imp.poisoned || imp.drunk)) {
      this.svc.logNuit(`l'Imp (${imp.name}) est ivre ou empoisonné : son attaque échoue, personne ne meurt.`);
      this.messageNuit = `⚠️ L'Imp (${imp.name}) est ivre ou empoisonné : son attaque échoue, personne ne meurt.`;
      this.suivant();
      return;
    }
    if (p && p.roleId === 'imp') {
      // L'Imp se suicide : un Serviteur devient le nouvel Imp
      this.impSuicide = true;
      this.impMort = p;
      return;
    }
    if (p && p.roleId === 'mayor' && this.vivants().length >= 5
        && (!this.svc.estProtege(p.id) || !this.svc.monkProtegeReellement())) {
      // Le Maire meurt la nuit avec 5+ vivants (pas de protection, ou protection factice) :
      // un autre joueur peut mourir à sa place.
      this.maireEnDetresse = p;
      return;
    }
    if (p && this.svc.estProtege(p.id)) {
      if (this.svc.monkProtegeReellement()) {
        // Cible protégée par le Monk : l'Imp échoue, personne ne meurt.
        this.svc.logImpProtege(p.id);
        this.messageNuit = `🛡️ ${p.name} est protégé par le Moine : personne ne meurt cette nuit.`;
      } else {
        // Monk ivre ou empoisonné : la protection échoue, la cible meurt quand même.
        this.svc.killPlayer(p.id);
        this.svc.logMonkDefaillant(p.id);
        this.messageNuit = `⚠️ Le Moine est ivre ou empoisonné : sa protection échoue, ${p.name} meurt.`;
      }
    } else if (p) {
      this.svc.killPlayer(p.id);
    }
    if (!this.svc.pendingFin()) { this.suivant(); } // attente de validation si fin détectée
  }

  maireEnDetresse: { id: string; name: string } | null = null;

  // Message affiché à l'écran après le choix de l'Imp (visible jusqu'à la fin de la nuit)
  messageNuit = '';

  remplacementsMaire() {
    return this.vivants().filter(p => p.id !== this.maireEnDetresse?.id);
  }

  mourirPourMaire(p: { id: string; name: string }): void {
    this.svc.killPlayer(p.id);
    this.svc.logNuit(`l'Imp attaque le Maire mais ${p.name} meurt à sa place.`);
    this.maireEnDetresse = null;
    this.suivant();
  }

  maireMeurtQuandMeme(): void {
    if (this.maireEnDetresse) {
      this.svc.killPlayer(this.maireEnDetresse.id);
      this.svc.logNuit('le Maire meurt sans utiliser son pouvoir de remplacement.');
    }
    this.maireEnDetresse = null;
    this.suivant();
  }

  impSuicide = false;
  impMort: { id: string } | null = null;

  annulerSuicide(): void {
    this.impSuicide = false;
    this.impMort = null;
  }

  // ---- Pouvoirs de journée ----
  messagePouvoir = '';

  // ---- Grimoire plein écran ----
  grimoireOuvert = false;

  /** Dernière entrée du journal : la cause de la fin de partie. */
  dernierLog(): string {
    const l = this.journal();
    return l.length ? l[l.length - 1] : '';
  }

  // Grimoire en mode "vue publique" (Spy) : pas d'états (ivre, poisonné, protégé...) ni d'actions
  grimoirePublic = false;

  // ---- Splashscreen des bluffs du Démon ----
  bluffsOuvert = false;

  estPoisoner(): boolean {
    const e = this.etape();
    return !!e && e.role.id === 'poisoner';
  }

  estMonk(): boolean {
    const e = this.etape();
    return !!e && e.role.id === 'monk';
  }

  estSpy(): boolean {
    const e = this.etape();
    return !!e && e.role.id === 'spy';
  }

  /** Cibles possibles du Monk : tous les vivants sauf lui-même. */
  ciblesMonk() {
    const moine = this.etape()?.playerId;
    return this.vivants().filter(p => p.id !== moine);
  }

  protegerCible(p: { id: string } | null): void {
    this.svc.proteger(p ? p.id : null);
    this.suivant(); // choix validé : étape suivante
  }

  nomRole(roleId: string | null): string {
    return (roleId && ROLE_MAP[roleId]?.name) || '?';
  }

  bluffsDetail(): { id: string; name: string; team: string; ability: string }[] {
    return this.g().bluffs.map(b => ({
      id: b,
      name: ROLE_MAP[b]?.name ?? '?',
      team: ROLE_MAP[b]?.team ?? '',
      ability: ROLE_MAP[b]?.ability ?? ''
    }));
  }

  grPos(i: number, total: number): { left: string; top: string } {
    const angle = (i / total) * Math.PI * 2 - Math.PI / 2; // départ en haut, sens horaire
    return {
      left: (50 + 41 * Math.cos(angle)) + '%',
      top: (50 + 41 * Math.sin(angle)) + '%'
    };
  }

  slayerDispo(): boolean {
    return !!this.joueurs().find(p => p.alive && p.roleId === 'slayer' && !p.drunk) && !this.g().slayerUsed;
  }

  virginDispo(): boolean {
    return !!this.joueurs().find(p => p.alive && p.roleId === 'virgin' && !p.drunk) && !this.g().virginUsed;
  }

  tirSlayer(p: { id: string; name: string }): void {
    this.messagePouvoir = this.svc.slayerShot(p.id);
  }

  virginNominee(p: { id: string; name: string }): void {
    this.messagePouvoir = this.svc.virginTrigger(p.id);
  }

  serviteursVivants() {
    return this.vivants().filter(p => p.roleId && ROLE_MAP[p.roleId].team === 'minion');
  }

  promouvoirImp(m: { id: string }): void {
    if (this.impMort) {
      // Nouveau Démon d'abord, mort de l'ancien ensuite (sinon la détection
      // automatique de fin de partie se déclencherait prématurément).
      this.svc.assignRole(m.id, 'imp');
      this.svc.killPlayer(this.impMort.id);
      this.svc.checkFin();
    }
    this.impSuicide = false;
    this.impMort = null;
    if (!this.svc.pendingFin()) { this.suivant(); }
  }

  executer(p: { id: string; name: string } | null): void {
    this.svc.executePlayer(p?.id ?? null);
    // Si une fin de partie est détectée, elle doit être validée avant de continuer.
    if (!this.svc.pendingFin()) {
      this.svc.nextNight(); // validation du vote : passage automatique à la nuit suivante
    }
  }

  // ---- Minuteur du jour ----
  minutes(): string { return String(Math.floor(this.restant / 60)).padStart(2, '0'); }
  secondes(): string { return String(this.restant % 60).padStart(2, '0'); }
  reste(): number { return this.restant; }

  setDuree(min: number): void {
    this.dureeMin = min;
    this.restant = min * 60;
    this.stopTimer();
    this.enCours = false;
  }

  toggleTimer(): void {
    if (this.enCours) { this.stopTimer(); this.enCours = false; }
    else {
      this.timerId = setInterval(() => {
        if (this.restant > 0) {
          this.restant--;
          if (this.restant === 0) { this.stopTimer(); this.enCours = false; }
        }
      }, 1000);
      this.enCours = true;
    }
  }

  resetTimer(): void {
    this.stopTimer();
    this.enCours = false;
    this.restant = this.dureeMin * 60;
  }

  private stopTimer(): void {
    if (this.timerId) { clearInterval(this.timerId); this.timerId = null; }
  }

  get ROLE_MAP() { return ROLE_MAP; }
  get TEAM_LABEL() { return TEAM_LABEL; }
}
