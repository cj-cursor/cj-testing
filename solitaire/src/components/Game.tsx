import { useState, useCallback, useEffect, useRef } from 'react';
import type { GameState, Location } from '../types';
import {
  createGame,
  drawFromStock,
  moveCards,
  undo,
  isWon,
  autoComplete,
} from '../gameLogic';
import { CardView, EmptySlot } from './CardView';
import './Game.css';

interface Selection {
  source: Location;
  cardIds: string[];
}

export function Game() {
  const [state, setState] = useState<GameState>(createGame);
  const [won, setWon] = useState(false);
  const [timer, setTimer] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const dragSourceRef = useRef<Location | null>(null);

  useEffect(() => {
    if (!timerActive || won) return;
    const interval = setInterval(() => setTimer(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [timerActive, won]);

  const startTimer = useCallback(() => {
    if (!timerActive) setTimerActive(true);
  }, [timerActive]);

  const handleNewGame = useCallback(() => {
    setState(createGame());
    setWon(false);
    setTimer(0);
    setTimerActive(false);
    setSelection(null);
  }, []);

  const handleUndo = useCallback(() => {
    setState(prev => undo(prev));
    setSelection(null);
  }, []);

  const handleDrawStock = useCallback(() => {
    startTimer();
    setState(prev => drawFromStock(prev));
    setSelection(null);
  }, [startTimer]);

  const tryMove = useCallback(
    (source: Location, dest: Location): boolean => {
      const result = moveCards(state, source, dest);
      if (result) {
        setState(result);
        if (isWon(result)) setWon(true);
        return true;
      }
      return false;
    },
    [state],
  );

  const handleDoubleClick = useCallback(
    (source: Location) => {
      startTimer();
      setSelection(null);
      for (let fi = 0; fi < 4; fi++) {
        if (tryMove(source, { zone: 'foundation', index: fi })) return;
      }
    },
    [tryMove, startTimer],
  );

  const handleCardClick = useCallback(
    (source: Location, cardIds: string[]) => {
      startTimer();

      if (selection) {
        const moved = tryMove(selection.source, source);
        setSelection(moved ? null : { source, cardIds });
      } else {
        setSelection({ source, cardIds });
      }
    },
    [selection, tryMove, startTimer],
  );

  const handleEmptyTableauClick = useCallback(
    (col: number) => {
      if (selection) {
        tryMove(selection.source, { zone: 'tableau', column: col, cardIndex: 0 });
        setSelection(null);
      }
    },
    [selection, tryMove],
  );

  const handleEmptyFoundationClick = useCallback(
    (fi: number) => {
      if (selection) {
        tryMove(selection.source, { zone: 'foundation', index: fi });
        setSelection(null);
      }
    },
    [selection, tryMove],
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, source: Location) => {
      startTimer();
      setSelection(null);
      dragSourceRef.current = source;
      e.dataTransfer.setData('text/plain', 'card');
      e.dataTransfer.effectAllowed = 'move';
    },
    [startTimer],
  );

  const handleDrop = useCallback(
    (dest: Location) => {
      const source = dragSourceRef.current;
      if (!source) return;
      const result = moveCards(state, source, dest);
      if (result) {
        setState(result);
        if (isWon(result)) setWon(true);
      }
      dragSourceRef.current = null;
    },
    [state],
  );

  const handleDragEnd = useCallback(() => {
    dragSourceRef.current = null;
  }, []);

  const handleAutoComplete = useCallback(() => {
    const result = autoComplete(state);
    if (result) {
      setState(result);
      setWon(true);
    }
  }, [state]);

  const canAutoComplete =
    !won &&
    state.stock.length === 0 &&
    state.waste.length === 0 &&
    state.tableau.every(col => col.every(c => c.faceUp));

  const preventDef = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const isSelected = (cardId: string) =>
    selection?.cardIds.includes(cardId) ?? false;

  return (
    <div className="game" onClick={() => setSelection(null)}>
      <header className="game-header">
        <div className="header-left">
          <h1 className="game-title">♠ Solitaire</h1>
        </div>
        <div className="header-stats">
          <div className="stat">
            <span className="stat-label">Moves</span>
            <span className="stat-value">{state.moves}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Score</span>
            <span className="stat-value">{state.score}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Time</span>
            <span className="stat-value">{formatTime(timer)}</span>
          </div>
        </div>
        <div className="header-right">
          <button className="btn btn-undo" onClick={handleUndo} disabled={state.history.length === 0}>
            ↩ Undo
          </button>
          {canAutoComplete && (
            <button className="btn btn-auto" onClick={handleAutoComplete}>
              ⚡ Auto
            </button>
          )}
          <button className="btn btn-new" onClick={handleNewGame}>
            ✦ New Game
          </button>
        </div>
      </header>

      <div className="game-board">
        <div className="top-row">
          <div className="stock-waste">
            <div className="stock-area" onClick={e => e.stopPropagation()}>
              {state.stock.length > 0 ? (
                <CardView
                  card={state.stock[state.stock.length - 1]}
                  onClick={handleDrawStock}
                  className="stock-card"
                />
              ) : (
                <EmptySlot
                  label="↻"
                  onClick={handleDrawStock}
                  className="stock-empty"
                />
              )}
              {state.stock.length > 0 && (
                <span className="pile-count">{state.stock.length}</span>
              )}
            </div>

            <div className="waste-area" onClick={e => e.stopPropagation()}>
              {state.waste.length > 0 ? (() => {
                const card = state.waste[state.waste.length - 1];
                return (
                  <CardView
                    card={card}
                    draggable
                    selected={isSelected(card.id)}
                    onDragStart={e => handleDragStart(e, { zone: 'waste' })}
                    onDragEnd={handleDragEnd}
                    onClick={() =>
                      handleCardClick({ zone: 'waste' }, [card.id])
                    }
                    onDoubleClick={() => handleDoubleClick({ zone: 'waste' })}
                  />
                );
              })() : (
                <EmptySlot />
              )}
            </div>
          </div>

          <div className="foundations">
            {state.foundations.map((foundation, fi) => (
              <div
                key={fi}
                className="foundation-area"
                onClick={e => e.stopPropagation()}
                onDragOver={preventDef}
                onDrop={() => handleDrop({ zone: 'foundation', index: fi })}
              >
                {foundation.length > 0 ? (() => {
                  const card = foundation[foundation.length - 1];
                  return (
                    <CardView
                      card={card}
                      draggable
                      onDragStart={e =>
                        handleDragStart(e, { zone: 'foundation', index: fi })
                      }
                      onDragEnd={handleDragEnd}
                      onClick={() =>
                        handleCardClick(
                          { zone: 'foundation', index: fi },
                          [card.id],
                        )
                      }
                    />
                  );
                })() : (
                  <EmptySlot
                    label={['♠', '♥', '♣', '♦'][fi]}
                    onDragOver={preventDef}
                    onDrop={() => handleDrop({ zone: 'foundation', index: fi })}
                    onClick={() => handleEmptyFoundationClick(fi)}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="tableau">
          {state.tableau.map((column, col) => (
            <div
              key={col}
              className="tableau-column"
              onClick={e => e.stopPropagation()}
              onDragOver={preventDef}
              onDrop={() =>
                handleDrop({ zone: 'tableau', column: col, cardIndex: column.length })
              }
            >
              {column.length === 0 ? (
                <EmptySlot
                  label="K"
                  onDragOver={preventDef}
                  onDrop={() =>
                    handleDrop({ zone: 'tableau', column: col, cardIndex: 0 })
                  }
                  onClick={() => handleEmptyTableauClick(col)}
                />
              ) : (
                column.map((card, ci) => {
                  const isFaceUp = card.faceUp;
                  const isTop = ci === column.length - 1;
                  const canDrag = isFaceUp;
                  const source: Location = {
                    zone: 'tableau',
                    column: col,
                    cardIndex: ci,
                  };
                  const ids = column.slice(ci).map(c => c.id);

                  return (
                    <CardView
                      key={card.id}
                      card={card}
                      selected={isSelected(card.id)}
                      style={{ marginTop: ci === 0 ? 0 : isFaceUp ? -95 : -110 }}
                      draggable={canDrag}
                      onDragStart={canDrag ? e => handleDragStart(e, source) : undefined}
                      onDragEnd={handleDragEnd}
                      onClick={
                        isFaceUp
                          ? () => handleCardClick(source, ids)
                          : undefined
                      }
                      onDoubleClick={
                        isTop && isFaceUp
                          ? () => handleDoubleClick(source)
                          : undefined
                      }
                    />
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>

      {won && (
        <div className="win-overlay">
          <div className="win-modal">
            <h2>🎉 You Win!</h2>
            <p>
              Moves: <strong>{state.moves}</strong> &middot; Score:{' '}
              <strong>{state.score}</strong> &middot; Time:{' '}
              <strong>{formatTime(timer)}</strong>
            </p>
            <button className="btn btn-new btn-large" onClick={handleNewGame}>
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
