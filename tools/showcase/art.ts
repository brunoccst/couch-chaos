/** The still art: each game's icon and scenery as SVG files, straight from the code that draws them. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { iconSvg as theatreIcon } from '../../packages/games/bad-answers/ui/art/icon.ts';
import { stageSvg as theatreStage } from '../../packages/games/bad-answers/ui/art/stage.ts';
import {
  backdrop as courtStage,
  icon as courtIcon,
} from '../../packages/games/couch-court/ui/art.ts';
import { iconSvg as cakeIcon } from '../../packages/games/hands-off-the-cake/ui/art/icon.ts';
import { stageSvg as cakeStage } from '../../packages/games/hands-off-the-cake/ui/art/stage.ts';
import {
  backdrop as lostStage,
  icon as lostIcon,
} from '../../packages/games/have-you-seen-this-monster/ui/art.ts';
import {
  backdrop as caveStage,
  icon as caveIcon,
} from '../../packages/games/the-dragon-is-only-napping/ui/art.ts';
import {
  backdrop as siteStage,
  icon as siteIcon,
} from '../../packages/games/it-was-straight-a-minute-ago/ui/art.ts';
import {
  backdrop as paradeStage,
  icon as paradeIcon,
} from '../../packages/games/i-saw-everything/ui/art.ts';
import {
  backdrop as atticStage,
  icon as atticIcon,
} from '../../packages/games/nobody-leaves-the-attic/ui/art.ts';
import { iconSvg as officeIcon } from '../../packages/games/suspiciously-true/ui/art/icon.ts';
import { stageSvg as officeStage } from '../../packages/games/suspiciously-true/ui/art/stage.ts';
import { iconSvg as masksIcon } from '../../packages/games/that-wasnt-me/ui/art/icon.ts';
import { stageSvg as masksStage } from '../../packages/games/that-wasnt-me/ui/art/stage.ts';
import { iconSvg as studioIcon } from '../../packages/games/thats-not-a-horse/ui/art/icon.ts';
import { stageSvg as studioStage } from '../../packages/games/thats-not-a-horse/ui/art/stage.ts';

const ART: Record<string, [icon: () => string, scenery: () => string]> = {
  'bad-answers': [theatreIcon, theatreStage],
  'suspiciously-true': [officeIcon, officeStage],
  'thats-not-a-horse': [studioIcon, studioStage],
  'hands-off-the-cake': [cakeIcon, cakeStage],
  'that-wasnt-me': [masksIcon, masksStage],
  'nobody-leaves-the-attic': [atticIcon, atticStage],
  'couch-court': [courtIcon, courtStage],
  'i-saw-everything': [paradeIcon, paradeStage],
  'have-you-seen-this-monster': [lostIcon, lostStage],
  'the-dragon-is-only-napping': [caveIcon, caveStage],
  'it-was-straight-a-minute-ago': [siteIcon, siteStage],
};

export function writeArt(folder: string): void {
  for (const [id, [icon, scenery]] of Object.entries(ART)) {
    writeFileSync(join(folder, `${id}-icon.svg`), icon());
    writeFileSync(join(folder, `${id}-scenery.svg`), scenery());
  }
}
