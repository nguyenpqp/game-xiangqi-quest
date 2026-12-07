import type { BoosterHandle, BoosterTap, DesignRect } from '@zp/nibble';
import { makeText } from '@zp/nibble/library/ui';
import { boosterButton, nudge } from '@zp/nibble/phaser';
import type Phaser from 'phaser';
import { t } from '../../i18n';
import { pressSpring, wirePress } from '../press-fx';
import { type BoosterId, boosterCard } from './booster-info';
import { type AssistContext, freeHintState, tapFreeHint } from './round-assists';

/**
 * In the kit's 128 px bottom row: an 88 px button lifted 18 px leaves room under its "Level N" pill for the name,
 * and the free space beside the button holds the info key.
 */
const BUTTON = { size: 88, y: -18 } as const;
const NAME = { y: 52, size: 22, maxWidth: 200 } as const;
const INFO = { x: 84, radius: 17, hitWidth: 72 } as const;
const INK = '#ffffff';
const OUTLINE = '#3b2614';
const PAPER = 0xfff4dc;
const WOOD = 0x7a4a24;

/**
 * A booster's slot for `hud.layBottomRow`: the kit's button, its name under it, and an "i" key that opens the
 * booster's card. A tap on a locked button opens the card too, since it does nothing else. The stuck rule's free Hint
 * (`free`) is the game's own button: its tap never reaches the kit's wallet, gate or refund.
 */
export function boosterSlot(
	scene: Phaser.Scene,
	ctx: AssistContext,
	id: BoosterId,
	use: (handle?: BoosterHandle) => void,
	canUse: () => boolean,
	free: boolean,
): Phaser.GameObjects.Container {
	const showInfo = () => {
		if (!ctx.paused) void ctx.introduce(boosterCard(id, ctx.boosters.state(id)));
	};
	const used = (handle?: BoosterHandle) => {
		// The kit dips the art on a press; the slot's bounce is on the button's root, which the kit leaves alone.
		bounce.up();
		use(handle);
	};
	const refused = (why: Exclude<BoosterTap, 'used'>) => {
		if (why === 'locked') showInfo();
		else nudge(scene, button);
	};
	const look = { icon: `ui/booster-${id}`, size: BUTTON.size };
	const button = boosterButton(
		scene,
		id,
		free
			? {
					...look,
					state: () => freeHintState(ctx),
					onTap: () => {
						const why = tapFreeHint(ctx, canUse, used);
						if (why !== 'used') refused(why);
					},
				}
			: { ...look, boosters: ctx.boosters, use: used, canUse, refused },
	).setY(BUTTON.y);
	const bounce = pressSpring(scene, button);
	const name = makeText(scene, {
		y: NAME.y,
		text: t(`booster.${id}.name`),
		size: NAME.size,
		color: INK,
		outline: { color: OUTLINE, px: 3 },
		maxWidth: NAME.maxWidth,
	});
	// The "i" is drawn, not written: it is a mark, the same in every Lang.
	const key = scene.add
		.graphics()
		.fillStyle(PAPER)
		.fillCircle(0, 0, INFO.radius)
		.lineStyle(3, WOOD)
		.strokeCircle(0, 0, INFO.radius)
		.fillStyle(WOOD)
		.fillCircle(0, -8, 2.5)
		.fillRect(-2, -3, 4, 12)
		.setPosition(INFO.x, BUTTON.y);
	const hit = scene.add
		.zone(INFO.x, BUTTON.y, INFO.hitWidth, BUTTON.size)
		.setName(`booster.${id}.info`)
		.setInteractive({ useHandCursor: true });
	// Before showInfo: the card pauses the scene, and a bounce started after the pause would play when it closes.
	wirePress(scene, hit, pressSpring(scene, key));
	hit.on('pointerup', showInfo);
	return scene.add.container(0, 0, [button, name, key, hit]);
}

/** The kit button's square in a slot from `boosterSlot`, once the row placed it: a Tutorial's hole. */
export function buttonRect(slot: Phaser.GameObjects.Container): DesignRect {
	const half = BUTTON.size / 2;
	return { x: slot.x - half, y: slot.y + BUTTON.y - half, width: BUTTON.size, height: BUTTON.size };
}
