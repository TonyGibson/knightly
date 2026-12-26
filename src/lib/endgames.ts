import { Chess, type Move } from 'chess.js';
import type { Puzzle } from './practice';

export type Lesson = {
  title: string;
  steps: string[];
  takeaway: string;
  goal: 'mate' | 'promote';
};

// Each entry begins on the learner's turn. The defender plays one illustrative continuation.
function scenario(
  id: string,
  title: string,
  setup: string,
  line: string,
  steps: string[],
  takeaway: string
): Puzzle {
  const game = new Chess(setup + ' - - 0 1');
  const goal = line.includes('=') ? 'promote' : 'mate';
  return {
    id: 'ending-' + id,
    fen: setup + ' - - 0 1',
    moves: line.split(' ').map((san) => game.move(san).lan),
    themes: [goal === 'mate' ? 'mate' : 'promotion'],
    rating: 0,
    lesson: { title, steps, takeaway, goal }
  };
}

export const endings = [
  {
    name: 'King & pawn',
    plan: 'Lead with your king and escort the pawn to promotion.',
    positions: [
      scenario(
        'escort',
        'Guard the last step',
        '8/4Pk2/3K4/8/8/8/8/8 w',
        'Kd7 Kf6 e8=Q',
        [
          'The black king guards e8. If you promote now, it can take your new piece. Move your king beside the pawn so it will guard e8.',
          'Black has stepped back. Your king protects e8. Push the pawn and choose a queen or rook.'
        ],
        'Your king took control of e8 before you promoted, so Black could never take the new piece.'
      ),
      scenario(
        'opposition',
        'Make the king give way',
        '4k3/8/4K3/4P3/8/8/8/8 w',
        'Kd6 Kf8 e6 Ke8 e7 Kf7 Kd7 Kf6 e8=Q',
        [
          'The kings face each other with one square between them. Step left to clear the pawn’s path while keeping control of e7.',
          'Black has moved away. Push once while your king guards the pawn.',
          'Advance again. On e7 the pawn controls d8 and f8, so Black has to step aside.',
          'Black attacks your pawn. Bring your king alongside it to protect both e7 and e8.',
          'Your king controls the promotion square. Turn the pawn into a queen or rook.'
        ],
        'Your king went first, made room for the pawn and then protected the last step.'
      ),
      scenario(
        'black-pawn',
        'Promote as Black',
        '8/8/8/8/2p5/2k5/8/2K5 b',
        'Kd3 Kd1 c3 Kc1 c2 Kb2 Kd2 Kb3 c1=Q',
        [
          'Black pawns move toward rank 1. Step toward the d-file, keeping c2 under control.',
          'Your king protects c3. Bring the pawn up beside it.',
          'Push to take away b1 and d1. The white king must leave the promotion square.',
          'Keep the pawn safe and take control of c1 with your king.',
          'Promote now. Can White take the new piece?'
        ],
        'The same escort works in both directions. Keep the king close enough to guard the final square.'
      )
    ]
  },
  {
    name: 'King & rook',
    plan: 'Cut off a rank, bring the kings face to face and give the final check.',
    positions: [
      scenario(
        'rook-wall',
        'Seal the back rank',
        '5k2/8/5K2/8/8/8/8/R7 w',
        'Ra8#',
        ['Your king covers e7, f7 and g7. Check along the back rank from a safe distance.'],
        'The rook covers the whole rank. Your king takes away every exit toward the center.'
      ),
      scenario(
        'rook-wait',
        'Wait for the kings to line up',
        'r7/8/8/8/8/3k4/8/4K3 b',
        'Rf8 Kd1 Rf1#',
        [
          'An immediate check lets White escape to f2. Slide the rook across to the f-file to close that exit and pass the turn.',
          'The kings now face each other. Check along rank 1 to finish.'
        ],
        'A quiet rook move forced the king into place. Check once your king closes the escape squares.'
      ),
      scenario(
        'rook-box',
        'Shrink the box',
        '8/3k4/8/3K4/8/8/8/R7 w',
        'Ra7+ Kd8 Ke6 Kc8 Kd6 Kb8 Rg7 Kc8 Rf7 Kb8 Kc6 Ka8 Kb6 Kb8 Rf8#',
        [
          'Your king controls c6, d6 and e6. Check across rank 7 to drive Black onto the back rank.',
          'Keep the rook on rank 7 as a wall. Bring your king closer on the e-file.',
          'Follow Black one file to the left with your king. Keep the rook cutting off rank 7.',
          'The black king attacks your rook. Keep the wall intact and move the rook far away to the g-file.',
          'A check now would let Black run along the back rank. Move the rook one square left to pass the turn.',
          'Follow the king toward the corner. Step to the c-file while staying on rank 6.',
          'Move your king one more file left. Black will have just one square.',
          'The kings are lined up. Deliver the check along the back rank.'
        ],
        'Use the rook to fence the king in. A waiting move lets the kings line up for mate.'
      )
    ]
  },
  {
    name: 'King & queen',
    plan: 'Protect your queen and learn when one more move would cause stalemate.',
    positions: [
      scenario(
        'queen-contact',
        'Give a protected check',
        '6k1/8/5K2/8/8/8/8/1Q6 w',
        'Qg6+ Kh8 Qg7#',
        [
          'Check on the g-file beside your king. Leave Black the corner.',
          'The king is in the corner. Give check next to it on a square your king defends.'
        ],
        'The king protects the queen, so the defender cannot capture the checking piece.'
      ),
      scenario(
        'queen-stalemate',
        'Avoid stalemate',
        '7k/8/5K2/8/8/8/8/1Q6 w',
        'Qb7 Kg8 Qg7#',
        [
          'A queen on g6 would leave Black no move and no check. Instead, move up the b-file to cut off rank 7.',
          'Your king protects g7. Bring the queen next to the black king with check.'
        ],
        'Before closing the last exit, check whether you are also giving check. Otherwise it is stalemate.'
      ),
      scenario(
        'queen-king',
        'Bring your king closer',
        '1q6/8/8/8/8/4k3/8/7K b',
        'Qb2 Kg1 Kf3 Kf1 Qf2#',
        [
          'Use the queen to keep the white king on rank 1. Move along the b-file, leaving g1 open.',
          'The queen holds the king on the edge. Step closer to guard the square where you will give mate.',
          'Move your queen next to the king. Your own king must protect the queen.'
        ],
        'Once your queen traps the king on the edge, bring up your own king to support the final check.'
      )
    ]
  },
  {
    name: 'Two bishops',
    plan: 'Use neighboring diagonals to take away both colors of escape square.',
    positions: [
      scenario(
        'bishops-finish',
        'Cover both colors',
        '7k/5K2/8/8/8/8/2B5/2B5 w',
        'Bb2#',
        ['The bishop on c2 covers h7. Your king controls g7 and g8. Check along the dark diagonal.'],
        'One bishop blocked the exit and the other delivered check.'
      ),
      scenario(
        'bishops-corner',
        'Force the corner',
        '7k/8/5K2/8/8/8/8/2BB4 w',
        'Kf7 Kh7 Bc2+ Kh8 Bb2#',
        [
          'Bring the king forward to cover g8. Leave Black exactly one square on the h-file.',
          'Use the light-squared bishop to check along the diagonal from c2 to h7.',
          'The light squares are covered. Check on the long dark diagonal.'
        ],
        'The bishops control different colors. Your king keeps the enemy king in their net.'
      ),
      scenario(
        'bishops-black',
        'Set up the diagonals',
        '8/8/8/8/8/5k2/8/2bb3K b',
        'Kf2 Kh2 Bg4 Kh1 Be3 Kh2 Bf4+ Kh1 Bf3#',
        [
          'Bring your king one step closer on the f-file to control g1 and g2.',
          'Bring the bishop from c1 to the g-file. It will later check on the diagonal to h2.',
          'Bring your other bishop closer to the corner via e3, leaving White a legal move.',
          'Check on the diagonal that leads to h2. White must retreat to h1.',
          'Your king guards the g-file exits. Use the other bishop to check on the h1 diagonal.'
        ],
        'The pair worked together, one bishop covering h2 and the other checking on h1.'
      )
    ]
  },
  {
    name: 'Bishop & knight',
    plan: 'Advanced · Steer the king to a corner that matches your bishop’s color.',
    positions: [
      scenario(
        'bn-corner',
        'Close the last exit',
        'k7/8/1K1N4/8/8/8/4B3/8 w',
        'Kc7 Ka7 Nc8+ Ka8 Bf3#',
        [
          'The bishop can check on a8, a light square. Move your king to cover b8 and b7, leaving a7 open.',
          'Use the knight to check on a7 and push the king back to a8. Land on the back rank.',
          'The knight guards a7 and your king guards b7 and b8. Check along the light diagonal to a8.'
        ],
        'A king and one minor piece cannot mate a bare king. Together the knight covers the escape and the bishop gives check.'
      ),
      scenario(
        'bn-net',
        'Build the mating net',
        '7k/8/5K2/5N2/8/8/8/2B5 w',
        'Kf7 Kh7 Ne7 Kh8 Ng6+ Kh7 Nf8+ Kh8 Bb2#',
        [
          'Your bishop is dark-squared, so aim for h8. Bring your king forward to shut off g8.',
          'Bring the knight to the e-file, ready to jump to g6 with check.',
          'Check from a square next to your king. Black must move to h7.',
          'Check again from the back rank. The knight must keep h7 covered after Black retreats.',
          'Complete the net with the bishop on the long dark diagonal.'
        ],
        'The king held the g-file exits. The knight took h7 away, leaving a bishop check for mate.'
      ),
      scenario(
        'bn-transfer',
        'From corner to corner',
        '6k1/5N2/5K2/8/4B3/8/8/8 w',
        'Bd3 Kf8 Bh7 Ke8 Ne5 Kd8 Ke6 Kc7 Nd7 Kc6 Bd3 Kc7 Be4 Kd8 Kd6 Ke8 Bg6+ Kd8 Nc5 Kc8 Be4 Kd8 Bc6 Kc8 Bd7+ Kb8 Kc6 Ka7 Kc7 Ka8 Kb6 Kb8 Na6+ Ka8 Bc6#',
        [
          'Your bishop can reach a8, but h8 is the wrong color. Retreat one diagonal step to d3 while still covering h7. The knight denies h8.',
          'Put the bishop on h7 so it covers g8. Black must keep moving toward a8.',
          'Start the knight’s zigzag toward the queenside. Jump to e5, controlling d7.',
          'Follow the king one file left. Keep control of d7 so Black cannot slip past you there.',
          'Move the knight to d7. From there it covers b8 and c5.',
          'Black is trying to escape. Return the bishop to d3 so it covers b5 and c4.',
          'Place the bishop on e4, cutting through d5 and c6.',
          'Step your king left to cover c7 and e7.',
          'Check with the bishop from g6 to push the king back toward a8.',
          'Jump to c5. The knight now guards b7 while the king controls c7, d7 and e7.',
          'Return the bishop to e4. Keep the knight in place to deny b7.',
          'Bring the bishop up to c6 so it can check from d7.',
          'Check from d7, forcing Black toward the corner.',
          'Move your king to c6 to support the next steps. The knight keeps b7 closed.',
          'Step forward to control b8 as well as b7.',
          'Move diagonally to b6. This shuts off a7 and forces Black onto b8.',
          'Check with the knight from the a-file. It will keep b8 covered.',
          'Your king guards a7 and b7. Give the final check on the diagonal to a8.'
        ],
        'You chased the king from the wrong end of the board to a8. The knight shut off b8 so the bishop could finish.'
      )
    ]
  }
];

export const endgameLessons = endings.flatMap((set) => set.positions);

export function reachesGoal(move: Move) {
  if (move.san.endsWith('#')) return true;
  if (move.promotion !== 'q' && move.promotion !== 'r') return false;
  const after = new Chess(move.after);
  return !after.isDraw() && !after.moves({ verbose: true }).some((reply) => reply.to === move.to);
}

export function explainEnding(game: Chess) {
  if (game.isCheckmate())
    return 'Checkmate. The king cannot escape, capture the checking piece or block the check.';
  if (game.isStalemate())
    return 'Stalemate. The king has no legal moves and is not in check. Leave an escape square until you can give check.';
  if (game.isInsufficientMaterial())
    return 'Draw. A king alone or with a single bishop or knight cannot mate a bare king.';
  if (game.isThreefoldRepetition())
    return 'Draw by repetition. Change the position instead of repeating the same moves.';
  if (game.isDraw())
    return 'Draw by the fifty-move rule. Try to make progress by shrinking the king’s space.';
  return '';
}
