import type { Card, GameState, Suit, Rank, Color, Location, HistoryEntry } from './types';

const SUITS: Suit[] = ['hearts', 'diamonds', 'clubs', 'spades'];
const RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export function getColor(suit: Suit): Color {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
}

export function getRankLabel(rank: Rank): string {
  switch (rank) {
    case 1: return 'A';
    case 11: return 'J';
    case 12: return 'Q';
    case 13: return 'K';
    default: return String(rank);
  }
}

export function getSuitSymbol(suit: Suit): string {
  switch (suit) {
    case 'hearts': return '♥';
    case 'diamonds': return '♦';
    case 'clubs': return '♣';
    case 'spades': return '♠';
  }
}

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  return deck;
}

function shuffle<T>(array: T[]): T[] {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function deepCloneCards(cards: Card[]): Card[] {
  return cards.map(c => ({ ...c }));
}

function deepCloneState(state: GameState): HistoryEntry {
  return {
    stock: deepCloneCards(state.stock),
    waste: deepCloneCards(state.waste),
    foundations: state.foundations.map(deepCloneCards),
    tableau: state.tableau.map(deepCloneCards),
    moves: state.moves,
    score: state.score,
  };
}

export function createGame(): GameState {
  const deck = shuffle(createDeck());
  const tableau: Card[][] = [];
  let idx = 0;

  for (let col = 0; col < 7; col++) {
    const column: Card[] = [];
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[idx++] };
      card.faceUp = row === col;
      column.push(card);
    }
    tableau.push(column);
  }

  const stock = deck.slice(idx).map(c => ({ ...c, faceUp: false }));

  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    moves: 0,
    score: 0,
    history: [],
  };
}

export function canPlaceOnTableau(card: Card, column: Card[]): boolean {
  if (column.length === 0) {
    return card.rank === 13; // only Kings on empty columns
  }
  const top = column[column.length - 1];
  if (!top.faceUp) return false;
  return getColor(card.suit) !== getColor(top.suit) && card.rank === top.rank - 1;
}

export function canPlaceOnFoundation(card: Card, foundation: Card[]): boolean {
  if (foundation.length === 0) {
    return card.rank === 1; // only Aces start foundations
  }
  const top = foundation[foundation.length - 1];
  return card.suit === top.suit && card.rank === top.rank + 1;
}

export function drawFromStock(state: GameState): GameState {
  const history = [...state.history, deepCloneState(state)];

  if (state.stock.length === 0) {
    // recycle waste back to stock
    const newStock = [...state.waste].reverse().map(c => ({ ...c, faceUp: false }));
    return {
      ...state,
      stock: newStock,
      waste: [],
      moves: state.moves + 1,
      score: Math.max(0, state.score - 20),
      history,
    };
  }

  const newStock = [...state.stock];
  const card = { ...newStock.pop()!, faceUp: true };
  return {
    ...state,
    stock: newStock,
    waste: [...state.waste, card],
    moves: state.moves + 1,
    history,
  };
}

export function moveCards(
  state: GameState,
  source: Location,
  dest: Location,
): GameState | null {
  const history = [...state.history, deepCloneState(state)];
  let cards: Card[] = [];
  const newState = {
    ...state,
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: state.foundations.map(f => [...f]),
    tableau: state.tableau.map(t => [...t]),
    history,
  };

  // Extract cards from source
  if (source.zone === 'waste') {
    if (newState.waste.length === 0) return null;
    cards = [{ ...newState.waste[newState.waste.length - 1] }];
    newState.waste = newState.waste.slice(0, -1);
  } else if (source.zone === 'foundation') {
    const f = newState.foundations[source.index];
    if (f.length === 0) return null;
    cards = [{ ...f[f.length - 1] }];
    newState.foundations[source.index] = f.slice(0, -1);
  } else if (source.zone === 'tableau') {
    const col = newState.tableau[source.column];
    cards = col.slice(source.cardIndex).map(c => ({ ...c }));
    newState.tableau[source.column] = col.slice(0, source.cardIndex);
  } else {
    return null;
  }

  if (cards.length === 0) return null;

  // Place cards at destination
  let scoreChange = 0;
  if (dest.zone === 'foundation') {
    if (cards.length !== 1) return null;
    if (!canPlaceOnFoundation(cards[0], newState.foundations[dest.index])) return null;
    newState.foundations[dest.index] = [...newState.foundations[dest.index], cards[0]];
    scoreChange = 10;
    if (source.zone === 'waste') scoreChange += 5;
  } else if (dest.zone === 'tableau') {
    if (!canPlaceOnTableau(cards[0], newState.tableau[dest.column])) return null;
    newState.tableau[dest.column] = [...newState.tableau[dest.column], ...cards];
    if (source.zone === 'waste') scoreChange = 5;
    if (source.zone === 'foundation') scoreChange = -15;
  } else {
    return null;
  }

  // Flip the top card of source tableau column if needed
  if (source.zone === 'tableau') {
    const srcCol = newState.tableau[source.column];
    if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
      newState.tableau[source.column] = [
        ...srcCol.slice(0, -1),
        { ...srcCol[srcCol.length - 1], faceUp: true },
      ];
      scoreChange += 5;
    }
  }

  newState.moves += 1;
  newState.score = Math.max(0, newState.score + scoreChange);

  return newState;
}

export function undo(state: GameState): GameState {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1];
  return {
    ...prev,
    history: state.history.slice(0, -1),
  };
}

export function isWon(state: GameState): boolean {
  return state.foundations.every(f => f.length === 13);
}

export function autoComplete(state: GameState): GameState | null {
  // Only auto-complete if all tableau cards are face-up
  const allFaceUp = state.tableau.every(col => col.every(c => c.faceUp));
  if (!allFaceUp || state.stock.length > 0 || state.waste.length > 0) return null;

  const current = { ...state, tableau: state.tableau.map(t => [...t]), foundations: state.foundations.map(f => [...f]) };
  let moved = true;

  while (moved) {
    moved = false;
    for (let col = 0; col < 7; col++) {
      const column = current.tableau[col];
      if (column.length === 0) continue;
      const card = column[column.length - 1];
      for (let fi = 0; fi < 4; fi++) {
        if (canPlaceOnFoundation(card, current.foundations[fi])) {
          current.tableau[col] = column.slice(0, -1);
          current.foundations[fi] = [...current.foundations[fi], card];
          current.score += 10;
          current.moves += 1;
          moved = true;
          break;
        }
      }
    }
  }

  if (isWon(current)) return current;
  return null;
}

export function findAutoMoveToFoundation(state: GameState): { source: Location; destIndex: number } | null {
  // Check waste
  if (state.waste.length > 0) {
    const card = state.waste[state.waste.length - 1];
    for (let fi = 0; fi < 4; fi++) {
      if (canPlaceOnFoundation(card, state.foundations[fi])) {
        return { source: { zone: 'waste' }, destIndex: fi };
      }
    }
  }

  // Check tableau tops
  for (let col = 0; col < 7; col++) {
    const column = state.tableau[col];
    if (column.length === 0) continue;
    const card = column[column.length - 1];
    if (!card.faceUp) continue;
    for (let fi = 0; fi < 4; fi++) {
      if (canPlaceOnFoundation(card, state.foundations[fi])) {
        return {
          source: { zone: 'tableau', column: col, cardIndex: column.length - 1 },
          destIndex: fi,
        };
      }
    }
  }

  return null;
}
