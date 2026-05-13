/**
 * Complete Chess Engine - handles all rules, move generation, validation
 */
class Chess {
    static PIECES = { KING: 'k', QUEEN: 'q', ROOK: 'r', BISHOP: 'b', KNIGHT: 'n', PAWN: 'p' };
    static WHITE = 'w';
    static BLACK = 'b';
    static START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    constructor(fen) {
        this.reset(fen);
    }

    reset(fen = Chess.START_FEN) {
        this.board = new Array(64).fill(null);
        this.turn = Chess.WHITE;
        this.castling = { K: true, Q: true, k: true, q: true };
        this.enPassant = -1;
        this.halfMoves = 0;
        this.fullMoves = 1;
        this.history = [];
        this.moveList = []; // SAN moves
        this.positionHistory = [];
        this._loadFen(fen);
        this.positionHistory.push(this._positionKey());
    }

    _loadFen(fen) {
        const parts = fen.split(' ');
        const rows = parts[0].split('/');
        for (let r = 0; r < 8; r++) {
            let c = 0;
            for (const ch of rows[r]) {
                if (ch >= '1' && ch <= '8') { c += parseInt(ch); }
                else {
                    const color = ch === ch.toUpperCase() ? Chess.WHITE : Chess.BLACK;
                    this.board[r * 8 + c] = { type: ch.toLowerCase(), color };
                    c++;
                }
            }
        }
        this.turn = parts[1] === 'b' ? Chess.BLACK : Chess.WHITE;
        const c = parts[2];
        this.castling = { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') };
        if (parts[3] !== '-') {
            const file = parts[3].charCodeAt(0) - 97;
            const rank = 8 - parseInt(parts[3][1]);
            this.enPassant = rank * 8 + file;
        } else {
            this.enPassant = -1;
        }
        this.halfMoves = parseInt(parts[4]) || 0;
        this.fullMoves = parseInt(parts[5]) || 1;
    }

    fen() {
        let fen = '';
        for (let r = 0; r < 8; r++) {
            let empty = 0;
            for (let c = 0; c < 8; c++) {
                const p = this.board[r * 8 + c];
                if (!p) { empty++; }
                else {
                    if (empty > 0) { fen += empty; empty = 0; }
                    fen += p.color === Chess.WHITE ? p.type.toUpperCase() : p.type;
                }
            }
            if (empty > 0) fen += empty;
            if (r < 7) fen += '/';
        }
        fen += ' ' + this.turn;
        let cast = '';
        if (this.castling.K) cast += 'K';
        if (this.castling.Q) cast += 'Q';
        if (this.castling.k) cast += 'k';
        if (this.castling.q) cast += 'q';
        fen += ' ' + (cast || '-');
        if (this.enPassant >= 0) {
            const f = this.enPassant % 8;
            const r = Math.floor(this.enPassant / 8);
            fen += ' ' + String.fromCharCode(97 + f) + (8 - r);
        } else {
            fen += ' -';
        }
        fen += ' ' + this.halfMoves + ' ' + this.fullMoves;
        return fen;
    }

    _positionKey() {
        // Board + turn + castling + en passant for threefold detection
        let key = '';
        for (let i = 0; i < 64; i++) {
            const p = this.board[i];
            key += p ? (p.color === Chess.WHITE ? p.type.toUpperCase() : p.type) : '.';
        }
        key += this.turn;
        key += (this.castling.K ? 'K' : '') + (this.castling.Q ? 'Q' : '') +
               (this.castling.k ? 'k' : '') + (this.castling.q ? 'q' : '');
        key += this.enPassant >= 0 ? this.enPassant : '-';
        return key;
    }

    pieceAt(sq) { return this.board[sq]; }

    _sqName(sq) {
        return String.fromCharCode(97 + (sq % 8)) + (8 - Math.floor(sq / 8));
    }

    _parseSq(name) {
        return (8 - parseInt(name[1])) * 8 + (name.charCodeAt(0) - 97);
    }

    // Generate all pseudo-legal moves for a side
    _generateMoves(color) {
        const moves = [];
        for (let sq = 0; sq < 64; sq++) {
            const p = this.board[sq];
            if (!p || p.color !== color) continue;
            const r = Math.floor(sq / 8), c = sq % 8;
            switch (p.type) {
                case 'p': this._pawnMoves(sq, r, c, color, moves); break;
                case 'n': this._knightMoves(sq, r, c, color, moves); break;
                case 'b': this._slideMoves(sq, r, c, color, moves, [[-1,-1],[-1,1],[1,-1],[1,1]]); break;
                case 'r': this._slideMoves(sq, r, c, color, moves, [[-1,0],[1,0],[0,-1],[0,1]]); break;
                case 'q': this._slideMoves(sq, r, c, color, moves, [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]]); break;
                case 'k': this._kingMoves(sq, r, c, color, moves); break;
            }
        }
        return moves;
    }

    _pawnMoves(sq, r, c, color, moves) {
        const dir = color === Chess.WHITE ? -1 : 1;
        const startRank = color === Chess.WHITE ? 6 : 1;
        const promoRank = color === Chess.WHITE ? 0 : 7;

        // Forward
        const fwd = sq + dir * 8;
        if (fwd >= 0 && fwd < 64 && !this.board[fwd]) {
            if (Math.floor(fwd / 8) === promoRank) {
                for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: fwd, promotion: pr });
            } else {
                moves.push({ from: sq, to: fwd });
                // Double push
                if (r === startRank) {
                    const fwd2 = sq + dir * 16;
                    if (!this.board[fwd2]) moves.push({ from: sq, to: fwd2 });
                }
            }
        }
        // Captures
        for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc < 0 || nc > 7) continue;
            const cap = (r + dir) * 8 + nc;
            if (cap < 0 || cap >= 64) continue;
            const target = this.board[cap];
            if (target && target.color !== color) {
                if (Math.floor(cap / 8) === promoRank) {
                    for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: cap, promotion: pr });
                } else {
                    moves.push({ from: sq, to: cap });
                }
            }
            // En passant
            if (cap === this.enPassant) {
                moves.push({ from: sq, to: cap, enPassant: true });
            }
        }
    }

    _knightMoves(sq, r, c, color, moves) {
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const to = nr * 8 + nc;
            const t = this.board[to];
            if (!t || t.color !== color) moves.push({ from: sq, to });
        }
    }

    _slideMoves(sq, r, c, color, moves, dirs) {
        for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
                const to = nr * 8 + nc;
                const t = this.board[to];
                if (t) {
                    if (t.color !== color) moves.push({ from: sq, to });
                    break;
                }
                moves.push({ from: sq, to });
                nr += dr; nc += dc;
            }
        }
    }

    _kingMoves(sq, r, c, color, moves) {
        for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
            const to = nr * 8 + nc;
            const t = this.board[to];
            if (!t || t.color !== color) moves.push({ from: sq, to });
        }
        // Castling
        if (color === Chess.WHITE && sq === 60) {
            if (this.castling.K && !this.board[61] && !this.board[62] && this.board[63]?.type === 'r' && this.board[63]?.color === Chess.WHITE) {
                if (!this._isSquareAttacked(60, Chess.BLACK) && !this._isSquareAttacked(61, Chess.BLACK) && !this._isSquareAttacked(62, Chess.BLACK))
                    moves.push({ from: 60, to: 62, castle: 'K' });
            }
            if (this.castling.Q && !this.board[59] && !this.board[58] && !this.board[57] && this.board[56]?.type === 'r' && this.board[56]?.color === Chess.WHITE) {
                if (!this._isSquareAttacked(60, Chess.BLACK) && !this._isSquareAttacked(59, Chess.BLACK) && !this._isSquareAttacked(58, Chess.BLACK))
                    moves.push({ from: 60, to: 58, castle: 'Q' });
            }
        }
        if (color === Chess.BLACK && sq === 4) {
            if (this.castling.k && !this.board[5] && !this.board[6] && this.board[7]?.type === 'r' && this.board[7]?.color === Chess.BLACK) {
                if (!this._isSquareAttacked(4, Chess.WHITE) && !this._isSquareAttacked(5, Chess.WHITE) && !this._isSquareAttacked(6, Chess.WHITE))
                    moves.push({ from: 4, to: 6, castle: 'k' });
            }
            if (this.castling.q && !this.board[3] && !this.board[2] && !this.board[1] && this.board[0]?.type === 'r' && this.board[0]?.color === Chess.BLACK) {
                if (!this._isSquareAttacked(4, Chess.WHITE) && !this._isSquareAttacked(3, Chess.WHITE) && !this._isSquareAttacked(2, Chess.WHITE))
                    moves.push({ from: 4, to: 2, castle: 'q' });
            }
        }
    }

    _isSquareAttacked(sq, byColor) {
        const r = Math.floor(sq / 8), c = sq % 8;
        // Knight attacks
        for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
                const p = this.board[nr * 8 + nc];
                if (p && p.color === byColor && p.type === 'n') return true;
            }
        }
        // King attacks
        for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
                const p = this.board[nr * 8 + nc];
                if (p && p.color === byColor && p.type === 'k') return true;
            }
        }
        // Pawn attacks
        const pdir = byColor === Chess.WHITE ? 1 : -1; // pawns attack from this direction
        for (const dc of [-1, 1]) {
            const nr = r + pdir, nc = c + dc;
            if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
                const p = this.board[nr * 8 + nc];
                if (p && p.color === byColor && p.type === 'p') return true;
            }
        }
        // Slide attacks (rook/queen on straights, bishop/queen on diags)
        const slides = [
            { dirs: [[-1,0],[1,0],[0,-1],[0,1]], types: ['r','q'] },
            { dirs: [[-1,-1],[-1,1],[1,-1],[1,1]], types: ['b','q'] }
        ];
        for (const { dirs, types } of slides) {
            for (const [dr, dc] of dirs) {
                let nr = r + dr, nc = c + dc;
                while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
                    const p = this.board[nr * 8 + nc];
                    if (p) {
                        if (p.color === byColor && types.includes(p.type)) return true;
                        break;
                    }
                    nr += dr; nc += dc;
                }
            }
        }
        return false;
    }

    _findKing(color) {
        for (let i = 0; i < 64; i++) {
            const p = this.board[i];
            if (p && p.color === color && p.type === 'k') return i;
        }
        return -1;
    }

    isInCheck(color) {
        const kingSq = this._findKing(color);
        return this._isSquareAttacked(kingSq, color === Chess.WHITE ? Chess.BLACK : Chess.WHITE);
    }

    // Get all legal moves for current turn
    legalMoves() {
        const pseudo = this._generateMoves(this.turn);
        const legal = [];
        for (const move of pseudo) {
            if (this._isLegalMove(move)) legal.push(move);
        }
        return legal;
    }

    legalMovesFrom(sq) {
        return this.legalMoves().filter(m => m.from === sq);
    }

    _isLegalMove(move) {
        // Make move, check if own king is in check, undo
        const undo = this._makeMoveFast(move);
        const opp = this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE;
        const legal = !this.isInCheck(opp); // opp is the side that just moved
        this._undoMoveFast(undo);
        return legal;
    }

    _makeMoveFast(move) {
        const undo = {
            move,
            captured: this.board[move.to],
            castling: { ...this.castling },
            enPassant: this.enPassant,
            halfMoves: this.halfMoves,
            epCaptured: null
        };
        const piece = this.board[move.from];
        this.board[move.to] = piece;
        this.board[move.from] = null;
        // En passant capture
        if (move.enPassant) {
            const capSq = move.to + (piece.color === Chess.WHITE ? 8 : -8);
            undo.epCaptured = this.board[capSq];
            undo.epCapSq = capSq;
            this.board[capSq] = null;
        }
        // Castling rook
        if (move.castle) {
            if (move.castle === 'K') { this.board[61] = this.board[63]; this.board[63] = null; }
            if (move.castle === 'Q') { this.board[59] = this.board[56]; this.board[56] = null; }
            if (move.castle === 'k') { this.board[5] = this.board[7]; this.board[7] = null; }
            if (move.castle === 'q') { this.board[3] = this.board[0]; this.board[0] = null; }
        }
        // Promotion
        if (move.promotion) {
            this.board[move.to] = { type: move.promotion, color: piece.color };
        }
        // Update castling rights
        if (piece.type === 'k') {
            if (piece.color === Chess.WHITE) { this.castling.K = false; this.castling.Q = false; }
            else { this.castling.k = false; this.castling.q = false; }
        }
        if (piece.type === 'r') {
            if (move.from === 63) this.castling.K = false;
            if (move.from === 56) this.castling.Q = false;
            if (move.from === 7) this.castling.k = false;
            if (move.from === 0) this.castling.q = false;
        }
        if (move.to === 63) this.castling.K = false;
        if (move.to === 56) this.castling.Q = false;
        if (move.to === 7) this.castling.k = false;
        if (move.to === 0) this.castling.q = false;
        // En passant square
        if (piece.type === 'p' && Math.abs(move.to - move.from) === 16) {
            this.enPassant = (move.from + move.to) / 2;
        } else {
            this.enPassant = -1;
        }
        this.turn = this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE;
        return undo;
    }

    _undoMoveFast(undo) {
        const { move } = undo;
        const piece = this.board[move.to];
        if (move.promotion) {
            this.board[move.from] = { type: 'p', color: piece.color };
        } else {
            this.board[move.from] = piece;
        }
        this.board[move.to] = undo.captured;
        if (move.enPassant) {
            this.board[undo.epCapSq] = undo.epCaptured;
        }
        if (move.castle) {
            if (move.castle === 'K') { this.board[63] = this.board[61]; this.board[61] = null; }
            if (move.castle === 'Q') { this.board[56] = this.board[59]; this.board[59] = null; }
            if (move.castle === 'k') { this.board[7] = this.board[5]; this.board[5] = null; }
            if (move.castle === 'q') { this.board[0] = this.board[3]; this.board[3] = null; }
        }
        this.castling = undo.castling;
        this.enPassant = undo.enPassant;
        this.halfMoves = undo.halfMoves;
        this.turn = this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE;
    }

    // Make a move (with full state tracking) - returns move object with SAN
    makeMove(from, to, promotion) {
        const legal = this.legalMoves();
        const move = legal.find(m =>
            m.from === from && m.to === to &&
            (!m.promotion || m.promotion === promotion)
        );
        if (!move) return null;

        const san = this._toSAN(move);
        const captured = this.board[move.to];
        const piece = this.board[move.from];

        // Save state for undo
        const state = {
            move: { ...move },
            captured,
            castling: { ...this.castling },
            enPassant: this.enPassant,
            halfMoves: this.halfMoves,
            fullMoves: this.fullMoves,
            san,
            epCaptured: null
        };

        // Half move clock
        if (piece.type === 'p' || captured || move.enPassant) {
            this.halfMoves = 0;
        } else {
            this.halfMoves++;
        }

        // Do the actual move
        this.board[move.to] = piece;
        this.board[move.from] = null;

        if (move.enPassant) {
            const capSq = move.to + (piece.color === Chess.WHITE ? 8 : -8);
            state.epCaptured = this.board[capSq];
            state.epCapSq = capSq;
            this.board[capSq] = null;
        }
        if (move.castle) {
            if (move.castle === 'K') { this.board[61] = this.board[63]; this.board[63] = null; }
            if (move.castle === 'Q') { this.board[59] = this.board[56]; this.board[56] = null; }
            if (move.castle === 'k') { this.board[5] = this.board[7]; this.board[7] = null; }
            if (move.castle === 'q') { this.board[3] = this.board[0]; this.board[0] = null; }
        }
        if (move.promotion) {
            this.board[move.to] = { type: move.promotion, color: piece.color };
        }

        // Update castling
        if (piece.type === 'k') {
            if (piece.color === Chess.WHITE) { this.castling.K = false; this.castling.Q = false; }
            else { this.castling.k = false; this.castling.q = false; }
        }
        if (piece.type === 'r') {
            if (move.from === 63) this.castling.K = false;
            if (move.from === 56) this.castling.Q = false;
            if (move.from === 7) this.castling.k = false;
            if (move.from === 0) this.castling.q = false;
        }
        if (move.to === 63) this.castling.K = false;
        if (move.to === 56) this.castling.Q = false;
        if (move.to === 7) this.castling.k = false;
        if (move.to === 0) this.castling.q = false;

        // En passant
        if (piece.type === 'p' && Math.abs(move.to - move.from) === 16) {
            this.enPassant = (move.from + move.to) / 2;
        } else {
            this.enPassant = -1;
        }

        if (this.turn === Chess.BLACK) this.fullMoves++;
        this.turn = this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE;

        this.history.push(state);
        this.moveList.push(san);
        this.positionHistory.push(this._positionKey());

        return {
            from: move.from,
            to: move.to,
            san,
            piece: piece.type,
            color: piece.color,
            captured: captured || (move.enPassant ? state.epCaptured : null),
            promotion: move.promotion,
            castle: move.castle,
            enPassant: move.enPassant
        };
    }

    undoMove() {
        if (this.history.length === 0) return null;
        const state = this.history.pop();
        this.moveList.pop();
        this.positionHistory.pop();
        const { move } = state;
        const piece = this.board[move.to];

        if (move.promotion) {
            this.board[move.from] = { type: 'p', color: piece.color };
        } else {
            this.board[move.from] = piece;
        }
        this.board[move.to] = state.captured;

        if (move.enPassant) {
            this.board[state.epCapSq] = state.epCaptured;
        }
        if (move.castle) {
            if (move.castle === 'K') { this.board[63] = this.board[61]; this.board[61] = null; }
            if (move.castle === 'Q') { this.board[56] = this.board[59]; this.board[59] = null; }
            if (move.castle === 'k') { this.board[7] = this.board[5]; this.board[5] = null; }
            if (move.castle === 'q') { this.board[0] = this.board[3]; this.board[3] = null; }
        }

        this.castling = state.castling;
        this.enPassant = state.enPassant;
        this.halfMoves = state.halfMoves;
        this.fullMoves = state.fullMoves;
        this.turn = this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE;
        return state;
    }

    _toSAN(move) {
        const piece = this.board[move.from];
        if (move.castle) return move.castle === 'K' || move.castle === 'k' ? 'O-O' : 'O-O-O';

        let san = '';
        const isCapture = this.board[move.to] || move.enPassant;
        const toName = this._sqName(move.to);

        if (piece.type === 'p') {
            if (isCapture) san = String.fromCharCode(97 + (move.from % 8)) + 'x';
            san += toName;
        } else {
            san = piece.type.toUpperCase();
            // Disambiguation
            const others = this._generateMoves(this.turn).filter(m =>
                m.to === move.to && m.from !== move.from &&
                this.board[m.from]?.type === piece.type &&
                this._isLegalMove(m)
            );
            if (others.length > 0) {
                const sameFile = others.some(m => (m.from % 8) === (move.from % 8));
                const sameRank = others.some(m => Math.floor(m.from / 8) === Math.floor(move.from / 8));
                if (!sameFile) san += String.fromCharCode(97 + (move.from % 8));
                else if (!sameRank) san += (8 - Math.floor(move.from / 8));
                else san += String.fromCharCode(97 + (move.from % 8)) + (8 - Math.floor(move.from / 8));
            }
            if (isCapture) san += 'x';
            san += toName;
        }
        if (move.promotion) san += '=' + move.promotion.toUpperCase();

        // Check / checkmate suffix
        const undo = this._makeMoveFast(move);
        if (this.isInCheck(this.turn)) {
            san += this.legalMoves().length === 0 ? '#' : '+';
        }
        this._undoMoveFast(undo);
        return san;
    }

    // Game state queries
    isCheckmate() {
        return this.isInCheck(this.turn) && this.legalMoves().length === 0;
    }

    isStalemate() {
        return !this.isInCheck(this.turn) && this.legalMoves().length === 0;
    }

    isDraw() {
        if (this.isStalemate()) return 'stalemate';
        if (this.halfMoves >= 100) return 'fifty-move';
        if (this._isThreefold()) return 'threefold';
        if (this._isInsufficientMaterial()) return 'insufficient';
        return false;
    }

    isGameOver() {
        if (this.isCheckmate()) return { over: true, winner: this.turn === Chess.WHITE ? Chess.BLACK : Chess.WHITE, reason: 'checkmate' };
        const draw = this.isDraw();
        if (draw) return { over: true, winner: null, reason: draw };
        return { over: false };
    }

    _isThreefold() {
        const current = this._positionKey();
        let count = 0;
        for (const key of this.positionHistory) {
            if (key === current) count++;
            if (count >= 3) return true;
        }
        return false;
    }

    _isInsufficientMaterial() {
        const pieces = [];
        for (let i = 0; i < 64; i++) {
            if (this.board[i]) pieces.push(this.board[i]);
        }
        if (pieces.length === 2) return true; // K vs K
        if (pieces.length === 3) {
            const nonKing = pieces.find(p => p.type !== 'k');
            if (nonKing && (nonKing.type === 'b' || nonKing.type === 'n')) return true;
        }
        if (pieces.length === 4) {
            const bishops = pieces.filter(p => p.type === 'b');
            if (bishops.length === 2 && bishops[0].color !== bishops[1].color) {
                // Check if same colored squares
                const sq1 = this.board.indexOf(this.board.find((p, i) => p === bishops[0] ? i : false));
                const sq2 = this.board.indexOf(this.board.find((p, i) => p === bishops[1] ? i : false));
                // Actually find proper indices
                let b1 = -1, b2 = -1;
                for (let i = 0; i < 64; i++) {
                    if (this.board[i] === bishops[0] && b1 === -1) b1 = i;
                    else if (this.board[i] === bishops[1]) b2 = i;
                }
                const color1 = (Math.floor(b1/8) + b1%8) % 2;
                const color2 = (Math.floor(b2/8) + b2%8) % 2;
                if (color1 === color2) return true;
            }
        }
        return false;
    }

    // Get all captured pieces
    getCapturedPieces() {
        const initial = { w: { p:8, n:2, b:2, r:2, q:1 }, b: { p:8, n:2, b:2, r:2, q:1 } };
        const current = { w: { p:0, n:0, b:0, r:0, q:0 }, b: { p:0, n:0, b:0, r:0, q:0 } };
        for (let i = 0; i < 64; i++) {
            const p = this.board[i];
            if (p && p.type !== 'k') current[p.color][p.type]++;
        }
        const captured = { w: {}, b: {} }; // captured BY white (black pieces taken), etc.
        for (const type of ['p','n','b','r','q']) {
            captured.w[type] = initial.b[type] - current.b[type]; // black pieces captured by white
            captured.b[type] = initial.w[type] - current.w[type]; // white pieces captured by black
        }
        return captured;
    }

    getMaterialAdvantage() {
        const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };
        let w = 0, b = 0;
        for (let i = 0; i < 64; i++) {
            const p = this.board[i];
            if (p && p.type !== 'k') {
                if (p.color === Chess.WHITE) w += values[p.type];
                else b += values[p.type];
            }
        }
        return w - b;
    }
}
