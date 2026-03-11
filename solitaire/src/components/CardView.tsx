import type { Card } from '../types';
import { getColor, getRankLabel, getSuitSymbol } from '../gameLogic';
import './CardView.css';

interface CardViewProps {
  card: Card;
  style?: React.CSSProperties;
  onClick?: () => void;
  onDoubleClick?: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  selected?: boolean;
  className?: string;
}

export function CardView({
  card,
  style,
  onClick,
  onDoubleClick,
  draggable,
  onDragStart,
  onDragEnd,
  selected,
  className = '',
}: CardViewProps) {
  if (!card.faceUp) {
    return (
      <div
        className={`card card-back ${className}`}
        style={style}
        onClick={onClick}
      >
        <div className="card-back-pattern" />
      </div>
    );
  }

  const color = getColor(card.suit);
  const rank = getRankLabel(card.rank);
  const suit = getSuitSymbol(card.suit);

  return (
    <div
      className={`card card-front card-${color} ${selected ? 'card-selected' : ''} ${className}`}
      style={style}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onDoubleClick={e => {
        e.stopPropagation();
        onDoubleClick?.();
      }}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="card-corner card-corner-top">
        <span className="card-rank">{rank}</span>
        <span className="card-suit">{suit}</span>
      </div>
      <div className="card-center">
        <span className="card-center-suit">{suit}</span>
      </div>
      <div className="card-corner card-corner-bottom">
        <span className="card-rank">{rank}</span>
        <span className="card-suit">{suit}</span>
      </div>
    </div>
  );
}

export function EmptySlot({
  label,
  onDragOver,
  onDrop,
  onClick,
  className = '',
}: {
  label?: string;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`card empty-slot ${className}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
    >
      {label && <span className="empty-label">{label}</span>}
    </div>
  );
}
