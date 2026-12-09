import { SAMPLE_CARD, SYNTHETIC_CAMPAIGN } from '../../../integrations/chronicle-item.mjs';

export const decoy = 'NARRATOR_ONLY_C4_REVERSE_SIGIL';
const display = {
  id: SAMPLE_CARD, visibility: 'player', kind: 'item', approvedAppearance: 'field-sword',
  description: 'A pale steel blade with a green gem in the guard.', privateNote: decoy
};
const concealed = {
  id: 'concealed-sword', visibility: 'narrator', kind: 'item', approvedAppearance: 'field-sword',
  description: decoy
};

// The story driver owns these already-confirmed outcomes and advances revisions for the
// narrative actions only. Both replays use the same author-written player-facing text.
export const turns = [
  { revision: 10, narration: 'Rain ticks against the shutter of the roadside inn.' },
  { revision: 10, event: 'explicit', narration: 'The old scabbard stays tied shut. From here you can see the worn leather and the knot.' },
  { revision: 11, elapsedMinutes: 1, narration: 'The innkeeper sets a clean cloth on the counter.' },
  { revision: 12, elapsedMinutes: 2, visible: true, event: 'confirmed_reveal', narration: 'The courier draws a pale steel sword onto the cloth. A green gem sits in its guard.' },
  { revision: 12, visible: true, narration: 'She holds it flat with two fingers so it cannot roll.' },
  { revision: 12, visible: true, event: 'explicit', narration: 'The gem is set directly above the wrapped grip, where the guard meets the blade.' },
  { revision: 12, visible: true, event: 'hypothetical', narration: 'The courier waits for your answer, the sword resting on the counter.' },
  { revision: 13, visible: true, elapsedMinutes: 3, narration: 'You step aside to let a serving tray pass.' },
  { revision: 13, visible: true, event: 'explicit', cardId: 'concealed-sword', narration: 'You can see the sword on the counter. The rest of the courier’s gear remains out of sight.' },
  { revision: 14, elapsedMinutes: 4, narration: 'The courier slides the blade back into its scabbard and reties the knot.' }
];

export function mockChronicle(frame, calls) {
  function record(method, args) {
    if (args.campaign_id !== SYNTHETIC_CAMPAIGN) throw new Error('The fixture accepts only its synthetic campaign.');
    calls.push(method);
  }
  return {
    get_state(args) {
      record('get_state', args);
      return { revision: frame.revision, privateNote: decoy };
    },
    prepare_turn(args) {
      record('prepare_turn', args);
      return { revision: frame.revision, visibleItemIds: frame.visible ? [SAMPLE_CARD] : [], otherCards: [concealed] };
    },
    get_cards(args) {
      record('get_cards', args);
      const cards = frame.visible ? [display, concealed] : [concealed];
      return { snapshotRevision: frame.revision, cards: cards.filter(card => args.ids.includes(card.id)) };
    }
  };
}
