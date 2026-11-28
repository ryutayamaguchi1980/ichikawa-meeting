// 画面間で共有するアプリ本体の型

import type { Game } from '../systems/game';
import type { UI } from '../ui/ui';

export interface App {
  game: Game;
  ui: UI;
  render(): void;
  backToTitle(): void;
}
