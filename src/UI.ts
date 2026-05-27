import { POWERUP_META } from './Powerup';
import { Renderer } from './Renderer';
import { Tank } from './Tank';
import { GamePhase, MapStyle, MenuSettings, PowerupType, RoundModifier } from './types';

export class UI {
  private menuPanel = document.getElementById('menuPanel') as HTMLElement;
  private roundOverlay = document.getElementById('roundOverlay') as HTMLElement;
  private pauseOverlay = document.getElementById('pauseOverlay') as HTMLElement;
  private roundTitle = document.getElementById('roundTitle') as HTMLElement;
  private roundSubtitle = document.getElementById('roundSubtitle') as HTMLElement;
  private hud = document.getElementById('hud') as HTMLElement;
  private scoreboard = document.getElementById('scoreboard') as HTMLElement;
  private roundMeta = document.getElementById('roundMeta') as HTMLElement;
  private powerupBar = document.getElementById('powerupBar') as HTMLElement;
  private startButton = document.getElementById('startButton') as HTMLButtonElement;
  private soloBotsToggle = document.getElementById('soloBotsToggle') as HTMLInputElement;
  private playerCountButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#playerCountButtons button'));
  private mapStyleButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('#mapStyleButtons button'));

  private settings: MenuSettings;

  constructor(initialSettings: MenuSettings, onStart: (settings: MenuSettings) => void) {
    this.settings = initialSettings;
    this.syncMenuControls();
    this.startButton.addEventListener('click', () => onStart(this.settings));
    this.soloBotsToggle.addEventListener('change', () => {
      this.settings = { ...this.settings, soloBots: this.soloBotsToggle.checked };
    });

    for (const button of this.playerCountButtons) {
      button.addEventListener('click', () => {
        this.settings = {
          ...this.settings,
          playerCount: Number(button.dataset.playerCount) as 1 | 2 | 3,
        };
        this.syncMenuControls();
      });
    }

    for (const button of this.mapStyleButtons) {
      button.addEventListener('click', () => {
        this.settings = {
          ...this.settings,
          mapStyle: button.dataset.mapStyle as MapStyle,
        };
        this.syncMenuControls();
      });
    }
  }

  getSettings(): MenuSettings {
    return this.settings;
  }

  private syncMenuControls(): void {
    for (const button of this.playerCountButtons) {
      button.classList.toggle('is-active', Number(button.dataset.playerCount) === this.settings.playerCount);
    }
    for (const button of this.mapStyleButtons) {
      button.classList.toggle('is-active', button.dataset.mapStyle === this.settings.mapStyle);
    }
    this.soloBotsToggle.checked = this.settings.soloBots;
  }

  sync(snapshot: {
    phase: GamePhase;
    round: number;
    scoreToWin: number;
    tanks: Tank[];
    timer: number;
    modifier: RoundModifier;
    winnerText: string;
    isPractice: boolean;
  }): void {
    const showHud = snapshot.phase !== GamePhase.Menu;
    this.hud.classList.toggle('is-hidden', !showHud);
    this.menuPanel.classList.toggle('is-hidden', snapshot.phase !== GamePhase.Menu);
    this.pauseOverlay.classList.toggle('is-hidden', snapshot.phase !== GamePhase.Paused);

    const showRoundOverlay =
      snapshot.phase === GamePhase.Intro ||
      snapshot.phase === GamePhase.RoundOver ||
      snapshot.phase === GamePhase.MatchOver;
    this.roundOverlay.classList.toggle('is-hidden', !showRoundOverlay);

    if (snapshot.phase === GamePhase.Intro) {
      this.roundTitle.textContent = `Round ${snapshot.round}`;
      this.roundSubtitle.textContent = `${Renderer.getModifierLabel(snapshot.modifier)}${snapshot.isPractice ? ' · Practice' : ''}`;
    } else if (snapshot.phase === GamePhase.RoundOver) {
      this.roundTitle.textContent = snapshot.winnerText;
      this.roundSubtitle.textContent = 'Press Enter or Space';
    } else if (snapshot.phase === GamePhase.MatchOver) {
      this.roundTitle.textContent = snapshot.winnerText;
      this.roundSubtitle.textContent = 'Match over · Enter to restart';
    }

    this.scoreboard.innerHTML = '';
    for (const tank of snapshot.tanks) {
      const pill = document.createElement('div');
      pill.className = 'hud-pill';
      pill.style.borderColor = `${tank.color}55`;
      pill.innerHTML = `<strong style="color:${tank.color}">${tank.name}</strong> ${tank.wins}${snapshot.isPractice ? '' : ` / ${snapshot.scoreToWin}`}`;
      this.scoreboard.appendChild(pill);
    }

    this.roundMeta.innerHTML = '';
    const timerPill = document.createElement('div');
    timerPill.className = `hud-pill ${snapshot.timer < 15 ? 'hud-pill--warning' : ''}`;
    timerPill.textContent = snapshot.isPractice ? 'Practice' : `${Math.max(0, Math.ceil(snapshot.timer))}s`;
    this.roundMeta.appendChild(timerPill);

    const modifierPill = document.createElement('div');
    modifierPill.className = 'hud-pill';
    modifierPill.textContent = Renderer.getModifierLabel(snapshot.modifier);
    this.roundMeta.appendChild(modifierPill);

    this.powerupBar.innerHTML = '';
    for (const tank of snapshot.tanks) {
      const powers = tank.getActivePowerups();
      if (powers.length === 0) continue;
      for (const type of powers) {
        const meta = POWERUP_META[type as PowerupType];
        const pill = document.createElement('div');
        pill.className = 'hud-pill hud-pill--power';
        pill.style.borderColor = `${meta.color}55`;
        pill.textContent = `${tank.name} ${meta.icon} ${tank.getPowerupStatus(type as PowerupType)}`;
        this.powerupBar.appendChild(pill);
      }
    }
  }
}
