import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GameService } from './game.service';
import { HomeComponent } from './home.component';
import { SetupComponent } from './setup.component';
import { AssignComponent } from './assign.component';
import { PlayComponent } from './play.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, HomeComponent, SetupComponent, AssignComponent, PlayComponent],
  template: `
    <div class="fond">
      <app-home *ngIf="vue() === 'home'" />
      <app-setup *ngIf="vue() === 'setup'" />
      <app-assign *ngIf="vue() === 'assign'" />
      <app-play *ngIf="vue() === 'play'" />
    </div>
  `,
  styles: [`
    .fond { min-height: 100vh; }
  `]
})
export class AppComponent {
  constructor(private svc: GameService) {}
  vue() { return this.svc.view(); }
}
