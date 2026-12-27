import { Chess, type Color, type Move } from 'chess.js';

export type Line = {
  family: string;
  title: string;
  code: string;
  moves: string[];
  side: Color;
  notes?: string[];
  namedAt?: number;
  trap?: boolean;
};
export const key = (l: Line) => l.moves.join(' ');
function course(
  family: string,
  title: string,
  code: string,
  side: Color,
  namedAt: number,
  moves: string,
  ...notes: string[]
): Line {
  return { family, title, code, side, namedAt, moves: moves.split(' '), notes };
}

export const caro = 'Caro-Kann Defense',
  dragon = 'Accelerated Dragon',
  indian = 'King’s Indian Defense',
  english = 'English Opening',
  french = 'French Defense';
const ck = [
  'Support a future …d5 with your c-pawn. That way, if White takes on d5 you can recapture with a pawn.',
  'Challenge the e4 pawn with …d5. Your c6 pawn is ready to back it up.'
];
const sic = [
  'Attack d4 from the side. Trading this c-pawn for a central pawn is a good deal for Black.',
  'Develop the queen’s knight to add another attacker to d4.',
  'Trade your c-pawn for White’s d-pawn. Your rook can use the half-open c-file later.',
  'Make room for your bishop on g7. Skipping …d6 leaves you the option of playing …d5 in one go.'
];
const kid = [
  'Bring out your king’s knight to control e4. Let White build a center you can attack later.',
  'Move the g-pawn one step to prepare a long diagonal for your bishop.',
  'Put your bishop on the long diagonal. Once the knight moves, it will look straight at d4.',
  'Guard e5 with your d-pawn. White has more space, so prepare to challenge it.'
];
const fr = [
  'Support …d5 with your e-pawn. This gives you a strong center but limits the c8 bishop.',
  'Hit White’s e4 pawn with …d5. Your e6 pawn covers d5 if White takes.'
];
const eng = 'Start with the c-pawn. From c4 it controls d5 and leaves both central pawns flexible.';
function trap(...args: Parameters<typeof course>): Line {
  return { ...course(...args), trap: true };
}
const italian = 'Italian Game',
  london = 'London System',
  scholar = 'Scholar’s Mate';
const italianStart = [
  'Open the center and free your bishop and queen.',
  'Develop the knight with an attack on e5.',
  'Your bishop can target f7 from c4 and clear the way to castle. That leaves c3 free for your pawn to support d4.'
];
const londonStart = [
  'Put a pawn in the center. It controls e5 and c5.',
  'Get the bishop outside the pawn chain before you play e3.',
  'Support d4 and open the diagonal for your other bishop.',
  'Develop your knight to f3. It protects the center and makes room to castle.'
];
export const lessons: Line[] = [
  course(
    caro,
    'Advance Variation',
    'B12',
    'b',
    5,
    'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 Be3 cxd4 Nxd4 Nxd4',
    ...ck,
    'White’s pawn on e5 controls d6 and f6. Move your bishop off c8 before your pawn moves to e6 and blocks its path.',
    'Now that your bishop is free, play …e6 to reinforce d5 and open the way for your other bishop.',
    'Strike at the base of White’s pawn chain. The c-pawn can challenge d4, which supports e5.',
    'Bring your queen’s knight to c6. It attacks both central pawns on d4 and e5.',
    'Trade on d4. Removing this pawn takes away a defender of the advanced e5 pawn.',
    'Exchange knights on d4. After White recaptures, develop your remaining pieces and get your king safe.'
  ),
  course(
    caro,
    'Exchange Variation',
    'B13',
    'b',
    5,
    'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6',
    ...ck,
    'White took your d-pawn. Recapture with the c6 pawn. It restores your center, frees c6 for a knight and keeps your queen safe from attack.',
    'The c6 square is free. Develop your knight there to put pressure on d4.',
    'Develop your kingside knight to guard d5 and control e4.',
    'Develop the c8 bishop with tempo by attacking the queen along the diagonal from g4.',
    'White’s queen threatens b7. Defend it with your queen while keeping the rooks close to connected.',
    'Moving the pawn from e7 to e6 protects your pawn on d5 and opens a path for your bishop on f8.'
  ),
  course(
    caro,
    'Classical Variation',
    'B18',
    'b',
    8,
    'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7',
    ...ck,
    'White defended e4. Exchange the d-pawn for it to open a diagonal for your bishop.',
    'Develop your bishop with a threat. From f5 it attacks the knight on e4.',
    'The knight attacks your bishop. Retreat along the same diagonal to g6.',
    'Watch for h5 trapping your bishop. Push your h-pawn one square to give the bishop an escape.',
    'Develop the b8 knight to d7. This keeps c6 clear for your pawn and adds control over e5.',
    'Use the escape square you made. Your bishop can still aim at c2 from h7.'
  ),
  course(
    caro,
    'Panov Attack',
    'B14',
    'b',
    7,
    'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4',
    ...ck,
    'Recapture with the c6 pawn so you keep a pawn in the center.',
    'White attacks d5 immediately. Defend it by developing your knight to f6.',
    'Add another defender to d5. Moving the e-pawn also frees your dark-squared bishop.',
    'Pin the c3 knight to the king. This reduces White’s pressure on d5.'
  ),
  course(
    caro,
    'Two Knights Attack',
    'B11',
    'b',
    5,
    'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6',
    ...ck,
    'White brought both knights out early. Pin the knight on f3 to the queen with your light-squared bishop.',
    'White is chasing your bishop. Trade it for the f3 knight before locking your center.',
    'The white queen is out early. Reinforce d5 and open the diagonal for your remaining bishop.',
    'Develop your kingside knight with an attack on e4. It also helps defend d5.'
  ),
  course(
    caro,
    'Fantasy Variation',
    'B12',
    'b',
    5,
    'e4 c6 d4 d5 f3 dxe4 fxe4 e5 Nf3 exd4 Bc4 Nf6',
    ...ck,
    'White backed up e4 with the f-pawn. Exchange on e4 to draw that pawn away from the king.',
    'Challenge d4 straight away. Your e-pawn can move two squares while White’s king is still in the center.',
    'Trade on d4. If White recaptures with the knight, look for a chance to develop with tempo.',
    'The bishop targets f7. Develop the knight to f6 to attack e4 and get closer to castling.'
  ),
  course(
    dragon,
    'Modern Variation',
    'B35',
    'b',
    9,
    'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d5',
    ...sic,
    'Place the bishop on g7 to target the knight on d4 along the long diagonal.',
    'Attack e4 with your king’s knight and clear the way to castle.',
    'Castle before breaking open the center. The bishop on g7 helps shelter your king.',
    'Use the move you saved by skipping …d6. Push straight to d5. Your pawn attacks e4 and challenges White’s grip on the center.'
  ),
  course(
    dragon,
    'Maróczy Bind',
    'B36',
    'b',
    9,
    'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6 Nc3 O-O Be2 d6',
    ...sic,
    'White’s c4 and e4 pawns clamp down on d5. Put your bishop on g7 and aim at d4.',
    'Develop your knight to f6. Pressure on e4 ties a defender to the pawn.',
    'Castle now, while the center is stable.',
    'White controls d5 too well for a direct break. Play …d6 to free your c8 bishop.'
  ),
  course(
    dragon,
    'Exchange Variation',
    'B34',
    'b',
    9,
    'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Qd4 Nf6 e5 Nd5',
    ...sic,
    'Take back with the b-pawn. It moves toward the center, supports …d5 and opens the b-file.',
    'The queen eyes h8. Interpose your knight on f6 and attack e4.',
    'The e-pawn chases your knight. Use d5, supported by the pawn you put on c6.'
  ),
  course(
    indian,
    'Classical Variation',
    'E90',
    'b',
    11,
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
    ...kid,
    'Castle first. A safe king makes it easier to challenge the center.',
    'Challenge d4 with …e5. Your d6 pawn supports the push.',
    'Increase the pressure on d4 by developing the queenside knight.',
    'Retreat the attacked knight to e7. Later you can move the f6 knight and push …f5.'
  ),
  course(
    indian,
    'Sämisch Variation',
    'E80',
    'b',
    9,
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 Nge2 Nc6',
    ...kid,
    'White used f3 to secure e4. Get your king safe before opening lines.',
    'Attack d4 with the c-pawn. If White advances, look for play on the queenside.',
    'Point another piece at d4. Your b8 knight can join the fight from c6.'
  ),
  course(
    indian,
    'Four Pawns Attack',
    'E76',
    'b',
    9,
    'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6',
    ...kid,
    'White has spent four moves on pawns. Castle to make use of your lead in development.',
    'Strike at d4 before White can finish developing.',
    'Challenge the advanced pawn on d5. Exchanging there opens the e-file.'
  ),
  course(
    english,
    'Reversed Sicilian',
    'A28',
    'w',
    2,
    'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O',
    eng,
    'Develop your queenside knight to support a future jump into d5.',
    'Bring your other knight out with an attack on e5.',
    'Prepare to put your bishop on g2, where it can look through the center.',
    'Exchange a flank pawn for a center pawn. The c-file may be useful to your rook.',
    'Finish the bishop setup on g2. Your king now has a safe place to castle.',
    'Castle and bring your rook into play. Watch for a chance to play d4.'
  ),
  course(
    english,
    'Symmetrical Variation',
    'A35',
    'w',
    2,
    'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O',
    eng,
    'Add a second attacker to d5 with your queenside knight.',
    'Clear g2 for the bishop, which will aim at the knight on c6.',
    'Put your bishop on the long diagonal, adding pressure on d5.',
    'Develop the knight to f3 so the king can castle.',
    'Castle before you break the symmetry with a central push.'
  ),
  course(
    english,
    'Anglo-Indian Defense',
    'A15',
    'w',
    2,
    'c4 Nf6 Nc3 g6 e4 d6 d4 Bg7 Nf3 O-O Be2',
    eng,
    'Support e4 with your knight before occupying the center.',
    'Take the space Black is offering. Your knight protects the pawn on e4.',
    'Build a broad center with the d-pawn. This reaches a King’s Indian position.',
    'Develop a knight to defend d4 and prepare to castle.',
    'Place the bishop on e2 to finish preparing kingside castling.'
  ),
  course(
    french,
    'Advance Variation',
    'C02',
    'b',
    5,
    'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4 cxd4 Nf5',
    ...fr,
    'White has gained space. Attack the base of the chain, d4, with your c-pawn.',
    'Increase pressure on d4 with your queenside knight.',
    'Bring the queen to b6. It eyes b2 as well as d4 once your c-pawn captures.',
    'The e5 pawn covers f6. Take the h6 route so your knight can reach f5.',
    'Your c-pawn is attacked. Trade it for the pawn on d4.',
    'Jump to f5. Your knight becomes another attacker on d4.'
  ),
  course(
    french,
    'Exchange Variation',
    'C01',
    'b',
    5,
    'e4 e6 d4 d5 exd5 exd5 Bd3 Bd6 Nf3 Nf6 O-O O-O',
    ...fr,
    'Recapture with your e-pawn. You keep a pawn in the center and open the c8 bishop’s diagonal.',
    'Point your bishop at h2. It will face White’s king after castling.',
    'Develop the knight to f6 to defend d5 and clear the way for castling.',
    'Bring your king to safety and activate your rook.'
  ),
  course(
    french,
    'Winawer Variation',
    'C15',
    'b',
    6,
    'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7',
    ...fr,
    'Pin the knight that defends e4. It cannot move while its king is behind it.',
    'Attack the base of White’s pawn chain with …c5.',
    'Take the knight with check. White gets the bishop pair but ends up with doubled c-pawns.',
    'Develop the knight to e7. White’s e5 pawn makes f6 unsafe.'
  ),
  course(
    italian,
    'Giuoco Pianissimo',
    'C50',
    'w',
    7,
    'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O',
    ...italianStart,
    'Support e4 with d3. Your c1 bishop can now develop without weakening the center.',
    'Castle. The rook joins the game and your king leaves the center.'
  ),
  course(
    italian,
    'Two Knights Defense',
    'C55',
    'w',
    6,
    'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O',
    ...italianStart,
    'Black attacks e4 with the knight. Use your d-pawn to defend it and free the bishop.',
    'Castle before deciding whether to expand with c3 and d4.'
  ),
  course(
    london,
    'Classical setup',
    'D02',
    'w',
    3,
    'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3',
    ...londonStart,
    'Support d4 with c3. This triangle of pawns makes your center hard to break.',
    'Bring the b1 knight to d2. It supports a future e4 push.',
    'Retreat the attacked bishop to g3. If Black trades, the h-pawn can recapture.'
  ),
  course(
    london,
    'Against a kingside fianchetto',
    'A45',
    'w',
    4,
    'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 O-O',
    ...londonStart,
    'Develop the bishop to e2. Black’s bishop on g7 is looking toward d4.',
    'Castle before playing for more space in the center.'
  ),
  trap(
    scholar,
    'Four-move checkmate',
    'C20',
    'w',
    7,
    'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#',
    'Open the diagonal for your queen and bishop. This is a pattern to recognize when Black slips.',
    'The queen on h5 attacks e5 and eyes f7. Bringing it out early lets Black gain time if they defend.',
    'Aim the bishop at f7 too. The king is the only defender of that pawn.',
    'The knight attacks your queen but leaves f7 open. Capture there with the queen. The bishop protects it from the king.'
  ),
  trap(
    scholar,
    'Defend against Qh5',
    'C20',
    'b',
    3,
    'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6',
    'Meet e4 in the center. Keep an eye on f7.',
    'White attacks e5. Protect it with the b8 knight before chasing the queen.',
    'The queen and bishop both target f7. Play g6 to block their attack and chase the queen.',
    'White threatens mate again down the f-file. Develop your knight to f6 to block the queen.'
  ),
  trap(
    scholar,
    'Defend against Qf3',
    'C23',
    'b',
    5,
    'e4 e5 Bc4 Nc6 Qf3 Nf6',
    'Take an equal share of the center with e5.',
    'The bishop is watching f7. Develop the b8 knight and support your e-pawn.',
    'The queen now joins the bishop against f7. Develop your knight to f6 to cut off the queen.'
  ),
  trap(
    'Barnes Opening',
    'Fool’s Mate',
    'A00',
    'b',
    3,
    'f3 e5 g4 Qh4#',
    'White moved the f-pawn and weakened the diagonal to the king. Open your queen’s path with e5.',
    'The g-pawn has moved too. Check along the h4–e1 diagonal. White cannot block it or run.'
  ),
  trap(
    italian,
    'Fried Liver Attack',
    'C57',
    'w',
    11,
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+',
    ...italianStart,
    'Bring a second attacker to f7 with Ng5.',
    'Take the d-pawn that blocks your bishop. Watch which piece Black uses to respond.',
    'Black’s knight left f6. Sacrifice on f7 to attack the queen and rook and draw the king out.',
    'Check with the queen on f3 and attack the knight on d5 at the same time.'
  ),
  trap(
    italian,
    'Avoid the Fried Liver',
    'C58',
    'b',
    7,
    'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5',
    'Claim central space and open the diagonal for your f8 bishop.',
    'Protect the e5 pawn by developing the queen’s knight.',
    'Bring the g8 knight to f6 to attack e4. Watch for pressure on f7.',
    'The bishop and knight are targeting f7. Block the bishop with d5.',
    'Attack the bishop with the knight from c6. Taking on d5 with the other knight would invite Nxf7.'
  )
];
export function parseBook(tsv: string): Line[] {
  return tsv
    .trim()
    .split('\n')
    .map((row) => {
      const [code, name, pgn] = row.split('\t');
      const [family, title] = name.replaceAll("'", '’').split(': ');
      const moves = pgn.replace(/\d+\. /g, '').split(' ');
      const side = /Defense|Gambit Declined|Gambit Accepted/.test(family) ? 'b' : 'w';
      return { family, title: title || 'Starting position', code, moves, side };
    });
}
export function position(moves: string[]) {
  const game = new Chess();
  for (const m of moves) game.move(m);
  return game;
}
export const names = { p: 'pawn', r: 'rook', q: 'queen', b: 'bishop', n: 'knight', k: 'king' };
export function explain(game: Chess, m: Move) {
  const piece = names[m.piece];
  if (m.san.endsWith('#'))
    return 'Deliver checkmate. The king has no escape and the check cannot be blocked.';
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return 'Castle to move your king away from the center and bring a rook toward the middle.';
  if (m.captured) {
    const prev = game.history({ verbose: true }).at(-1);
    return (
      (prev?.to === m.to ? 'Recapture' : 'Capture') +
      ' the ' +
      names[m.captured] +
      ' on ' +
      m.to +
      ' with your ' +
      piece +
      '. ' +
      (m.san.endsWith('+')
        ? 'Check forces an immediate response.'
        : game.isAttacked(m.to, m.color === 'w' ? 'b' : 'w')
          ? 'Watch for a recapture on that square.'
          : 'The target square is undefended.')
    );
  }
  const after = new Chess(m.after);
  const pressure = after
    .board()
    .flat()
    .filter((p) => p && p.color !== m.color && after.attackers(p.square, m.color).includes(m.to));
  const target = pressure.sort((a, b) => 'kqrbnp'.indexOf(a!.type) - 'kqrbnp'.indexOf(b!.type))[0];
  if (target)
    return (
      'Move your ' +
      piece +
      ' to ' +
      m.to +
      ' to attack the ' +
      names[target.type] +
      ' on ' +
      target.square +
      '. Look for ways your opponent can respond.'
    );
  const center = ['e4', 'd4', 'e5', 'd5'] as const;
  const squares = center.filter((s) => after.attackers(s, m.color).includes(m.to));
  const goal = squares.length
    ? ' It controls ' + squares.join(' and ') + '.'
    : m.piece === 'p'
      ? ' Check the diagonals the pawn now covers.'
      : ' Look at which pieces protect it there.';
  return (
    (m.piece === 'p' ? 'Push' : 'Move') +
    ' your ' +
    piece +
    ' from ' +
    m.from +
    ' to ' +
    m.to +
    '.' +
    goal
  );
}
