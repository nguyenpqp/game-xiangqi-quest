import { kitHud } from '@zp/nibble/phaser';
import { restartKey } from './restart-key';

export const hud = kitHud({ bottom: true, right: restartKey });
