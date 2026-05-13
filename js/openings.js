/**
 * Chess Openings Database for "Learn with Om"
 * Each opening has: name, color (white/black), eco code, moves (UCI), 
 * explanations per move, and a summary of the opening's strategy.
 */
const OPENINGS_DB = {
    white: [
        {
            name: "Italian Game",
            eco: "C50",
            description: "A classical opening aiming for rapid development and control of the center. One of the oldest and most popular openings.",
            strategy: "White develops pieces quickly toward the center and kingside, preparing for an early castle. The bishop on c4 targets the weak f7 square.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "King's pawn opening — claim the center and open lines for the bishop and queen." },
                { uci: "e7e5", san: "e5", explanation: "Black mirrors, also claiming central space." },
                { uci: "g1f3", san: "Nf3", explanation: "Develop the knight to its best square, attacking Black's e5 pawn." },
                { uci: "b8c6", san: "Nc6", explanation: "Black defends the e5 pawn with the knight." },
                { uci: "f1c4", san: "Bc4", explanation: "The Italian Bishop! Targets the f7 pawn — the weakest point in Black's position. This defines the Italian Game." },
                { uci: "f8c5", san: "Bc5", explanation: "Black mirrors with the Giuoco Piano (\"Quiet Game\"), developing symmetrically." }
            ]
        },
        {
            name: "Ruy López",
            eco: "C60",
            description: "One of the most respected and deeply analyzed openings. Named after a 16th-century Spanish priest.",
            strategy: "White puts pressure on the knight defending e5, creating long-term strategic tension. Leads to rich middlegame positions.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "Control the center with the king's pawn." },
                { uci: "e7e5", san: "e5", explanation: "Black stakes a claim in the center." },
                { uci: "g1f3", san: "Nf3", explanation: "Attack the e5 pawn and develop a piece." },
                { uci: "b8c6", san: "Nc6", explanation: "Defend e5 with the knight." },
                { uci: "f1b5", san: "Bb5", explanation: "The Ruy López move! Pin pressure on the knight that defends e5. White threatens to eventually win the e5 pawn." },
                { uci: "a7a6", san: "a6", explanation: "The Morphy Defense — Black asks the bishop to declare its intentions." },
                { uci: "b5a4", san: "Ba4", explanation: "Retreat the bishop, maintaining the pin and pressure." },
                { uci: "g8f6", san: "Nf6", explanation: "Black counter-attacks the e4 pawn." }
            ]
        },
        {
            name: "Queen's Gambit",
            eco: "D06",
            description: "A classic opening where White offers a pawn to gain central control. Despite the name, it's not a true gambit since Black can't hold the pawn easily.",
            strategy: "White aims for a strong pawn center with c4 and d4, gaining space and piece activity.",
            moves: [
                { uci: "d2d4", san: "d4", explanation: "Queen's pawn opening — a solid central claim." },
                { uci: "d7d5", san: "d5", explanation: "Black occupies the center symmetrically." },
                { uci: "c2c4", san: "c4", explanation: "The Queen's Gambit! Offer a pawn to undermine Black's d5 pawn and dominate the center." },
                { uci: "e7e6", san: "e6", explanation: "Queen's Gambit Declined — Black solidly defends d5, though the bishop on c8 is blocked." },
                { uci: "b1c3", san: "Nc3", explanation: "Develop the knight, adding pressure to d5." },
                { uci: "g8f6", san: "Nf6", explanation: "Black develops and fights for the e4 square." },
                { uci: "c1g5", san: "Bg5", explanation: "Pin the knight on f6 against the queen, a classic setup in the Queen's Gambit." },
                { uci: "f8e7", san: "Be7", explanation: "Black unpins by developing the bishop." }
            ]
        },
        {
            name: "London System",
            eco: "D02",
            description: "A solid, easy-to-learn system. Great for beginners and club players who want a reliable setup against anything Black plays.",
            strategy: "White develops the dark-squared bishop to f4 early, builds a pyramid pawn structure, and aims for a safe, solid position.",
            moves: [
                { uci: "d2d4", san: "d4", explanation: "Start with the queen's pawn for a solid center." },
                { uci: "d7d5", san: "d5", explanation: "Black responds symmetrically." },
                { uci: "c1f4", san: "Bf4", explanation: "The London System's signature move! Develop the bishop before playing e3. This is what defines the opening." },
                { uci: "g8f6", san: "Nf6", explanation: "Black develops a knight." },
                { uci: "e2e3", san: "e3", explanation: "Solidify the d4 pawn and open a diagonal for the light-squared bishop." },
                { uci: "c7c5", san: "c5", explanation: "Black challenges White's center." },
                { uci: "c2c3", san: "c3", explanation: "Support d4 — White builds the classic London pyramid (pawns on d4, e3, c3)." },
                { uci: "b8c6", san: "Nc6", explanation: "Black continues development." }
            ]
        },
        {
            name: "King's Indian Attack",
            eco: "A07",
            description: "A flexible system where White fianchettoes the kingside bishop. Used by Fischer and other legends.",
            strategy: "White builds a compact kingside setup and can launch a kingside attack later. Very flexible — works against many Black setups.",
            moves: [
                { uci: "g1f3", san: "Nf3", explanation: "A flexible start — develop the knight without committing to a pawn structure yet." },
                { uci: "d7d5", san: "d5", explanation: "Black takes the center." },
                { uci: "g2g3", san: "g3", explanation: "Prepare to fianchetto the bishop — place it on the long diagonal." },
                { uci: "g8f6", san: "Nf6", explanation: "Black develops naturally." },
                { uci: "f1g2", san: "Bg2", explanation: "The fianchetto! The bishop controls the long diagonal from a1 to h8." },
                { uci: "c7c6", san: "c6", explanation: "Black reinforces d5." },
                { uci: "e1g1", san: "O-O", explanation: "Castle early for king safety. White's setup is nearly complete." },
                { uci: "c8f5", san: "Bf5", explanation: "Black develops the bishop outside the pawn chain." }
            ]
        },
        {
            name: "Scotch Game",
            eco: "C45",
            description: "An aggressive opening where White immediately opens the center. Favored by Kasparov.",
            strategy: "White opens the position early, aiming for active piece play and initiative rather than slow maneuvering.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "Start with the king's pawn." },
                { uci: "e7e5", san: "e5", explanation: "Black mirrors." },
                { uci: "g1f3", san: "Nf3", explanation: "Attack e5." },
                { uci: "b8c6", san: "Nc6", explanation: "Defend e5." },
                { uci: "d2d4", san: "d4", explanation: "The Scotch! Immediately challenge the center. More aggressive than Bb5 or Bc4." },
                { uci: "e5d4", san: "exd4", explanation: "Black captures, opening the position." },
                { uci: "f3d4", san: "Nxd4", explanation: "Recapture with the knight, centralizing it powerfully." },
                { uci: "g8f6", san: "Nf6", explanation: "Black counter-attacks the e4 pawn." }
            ]
        }
    ],
    black: [
        {
            name: "Sicilian Defense",
            eco: "B20",
            description: "The most popular response to 1.e4 at the top level. Black creates an asymmetric position, fighting for the initiative.",
            strategy: "Black avoids symmetry and fights for counterplay on the queenside while White attacks on the kingside. Sharp and complex!",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "White opens with the king's pawn." },
                { uci: "c7c5", san: "c5", explanation: "The Sicilian! Black fights for the d4 square without mirroring White. This creates immediate asymmetry." },
                { uci: "g1f3", san: "Nf3", explanation: "White develops, preparing to open the center." },
                { uci: "d7d6", san: "d6", explanation: "Solid — support e5 and prepare to develop pieces. This leads to many Sicilian variations." },
                { uci: "d2d4", san: "d4", explanation: "White strikes in the center." },
                { uci: "c5d4", san: "cxd4", explanation: "Capture! Black trades a flank pawn (c) for White's center pawn (d). This is the key exchange of the Sicilian." },
                { uci: "f3d4", san: "Nxd4", explanation: "White recaptures, centralizing the knight." },
                { uci: "g8f6", san: "Nf6", explanation: "Attack the e4 pawn immediately — Black plays actively." }
            ]
        },
        {
            name: "French Defense",
            eco: "C00",
            description: "A solid defense where Black builds a strong pawn chain. Favored by positional players.",
            strategy: "Black creates a solid pawn structure and aims to undermine White's center with ...c5 and ...f6. The light-squared bishop can be tricky to develop.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "White opens with the king's pawn." },
                { uci: "e7e6", san: "e6", explanation: "The French Defense! Prepare to challenge e4 with ...d5 next move. Solid but slightly passive." },
                { uci: "d2d4", san: "d4", explanation: "White builds a strong center." },
                { uci: "d7d5", san: "d5", explanation: "Now challenge e4! This is the core idea of the French — attack the center on move 2." },
                { uci: "b1c3", san: "Nc3", explanation: "White defends e4." },
                { uci: "g8f6", san: "Nf6", explanation: "Add more pressure to e4. Black keeps hitting the center." },
                { uci: "c1g5", san: "Bg5", explanation: "White pins the knight against the queen." },
                { uci: "f8e7", san: "Be7", explanation: "Break the pin and prepare to castle." }
            ]
        },
        {
            name: "Caro-Kann Defense",
            eco: "B10",
            description: "A rock-solid defense. Less dynamic than the Sicilian but gives Black a very healthy pawn structure.",
            strategy: "Black gets a solid position with no bad bishop (unlike the French). Aims for a safe, sound game with long-term prospects.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "White opens with the king's pawn." },
                { uci: "c7c6", san: "c6", explanation: "The Caro-Kann! Prepare ...d5 while keeping the light-squared bishop free (unlike the French)." },
                { uci: "d2d4", san: "d4", explanation: "White establishes a strong center." },
                { uci: "d7d5", san: "d5", explanation: "Strike at the center! The c6 pawn supports d5." },
                { uci: "b1c3", san: "Nc3", explanation: "White defends e4." },
                { uci: "d5e4", san: "dxe4", explanation: "Capture! Black opens the position and will develop the bishop to f5 or g4." },
                { uci: "c3e4", san: "Nxe4", explanation: "White recaptures with a strong centralized knight." },
                { uci: "c8f5", san: "Bf5", explanation: "Excellent! The bishop develops to its best square — this is the Caro-Kann's big advantage over the French." }
            ]
        },
        {
            name: "King's Indian Defense",
            eco: "E60",
            description: "A hypermodern defense where Black lets White build a center, then attacks it. Bobby Fischer's weapon of choice as Black.",
            strategy: "Black fianchettoes the kingside bishop and prepares a powerful kingside attack with ...f5 or ...e5.",
            moves: [
                { uci: "d2d4", san: "d4", explanation: "White opens with the queen's pawn." },
                { uci: "g8f6", san: "Nf6", explanation: "Develop and control e4 — a flexible response." },
                { uci: "c2c4", san: "c4", explanation: "White grabs more space in the center." },
                { uci: "g7g6", san: "g6", explanation: "The King's Indian setup! Prepare to fianchetto the bishop to g7." },
                { uci: "b1c3", san: "Nc3", explanation: "White continues development." },
                { uci: "f8g7", san: "Bg7", explanation: "The fianchetto — this bishop becomes a monster on the long diagonal, aiming at White's center." },
                { uci: "e2e4", san: "e4", explanation: "White builds a massive center." },
                { uci: "d7d6", san: "d6", explanation: "Solid — prepare ...e5 to challenge the center. The classic King's Indian structure." }
            ]
        },
        {
            name: "Slav Defense",
            eco: "D10",
            description: "One of the most solid defenses against the Queen's Gambit. The bishop stays free unlike in the QGD.",
            strategy: "Black defends d5 with c6, keeping the light-squared bishop free to develop. Very solid and reliable.",
            moves: [
                { uci: "d2d4", san: "d4", explanation: "White opens with the queen's pawn." },
                { uci: "d7d5", san: "d5", explanation: "Occupy the center." },
                { uci: "c2c4", san: "c4", explanation: "The Queen's Gambit." },
                { uci: "c7c6", san: "c6", explanation: "The Slav! Defend d5 with the c-pawn, keeping the diagonal open for the light-squared bishop." },
                { uci: "g1f3", san: "Nf3", explanation: "White develops." },
                { uci: "g8f6", san: "Nf6", explanation: "Develop and contest e4." },
                { uci: "b1c3", san: "Nc3", explanation: "Add pressure to d5." },
                { uci: "c8f5", san: "Bf5", explanation: "Develop the bishop outside the pawn chain — this is the Slav's main advantage!" }
            ]
        },
        {
            name: "Scandinavian Defense",
            eco: "B01",
            description: "An aggressive, direct response to 1.e4. Black immediately challenges the center. Simple to learn!",
            strategy: "Black trades the d-pawn for White's e-pawn, then develops quickly. Easy to understand and play.",
            moves: [
                { uci: "e2e4", san: "e4", explanation: "White opens with the king's pawn." },
                { uci: "d7d5", san: "d5", explanation: "The Scandinavian! Challenge e4 immediately — the most direct response possible." },
                { uci: "e4d5", san: "exd5", explanation: "White captures." },
                { uci: "d8d5", san: "Qxd5", explanation: "Recapture with the queen. Yes, the queen comes out early, but Black gets open development." },
                { uci: "b1c3", san: "Nc3", explanation: "White develops and attacks the queen." },
                { uci: "d5a5", san: "Qa5", explanation: "The queen retreats to a safe, active square. From here it eyes the e1-a5 diagonal." },
                { uci: "d2d4", san: "d4", explanation: "White establishes a center." },
                { uci: "g8f6", san: "Nf6", explanation: "Develop naturally — Black has easy, straightforward development." }
            ]
        }
    ]
};
