import type { Timestamp } from "firebase/firestore";

export type RoomStatus = "lobby" | "playing" | "revealing" | "result";
export type PlayerRole = "player" | "spectator" | "kicked";

export interface RoomSettings {
  cardsPerPlayer: number;
  maxLife: number;
}

export interface StagedCard {
  cardId: string;
  uid: string;
  playerName: string;
  value: number;
  hint: string;
  stagedAt: number;
}

export interface RevealedCard extends StagedCard {
  stagedIndex?: number;
  isMistake: boolean;
  lifeDecremented: boolean;
  revealedAt: number;
}

export interface RoomDoc {
  status: RoomStatus;
  hostUid: string;
  roundId: number;
  settings: RoomSettings;
  currentTopic: string;
  life: number;
  isDefeated: boolean;
  activeUids: string[];
  activeCardIds: string[];
  stagedCards: StagedCard[];
  revealedCards: RevealedCard[];
  createdAt: Timestamp | null;
  expiresAt: Timestamp;
}

export interface PlayerDoc {
  uid: string;
  name: string;
  role: PlayerRole;
  cardIds: string[];
  hints: Record<string, string>;
  joinedAt: Timestamp | null;
  lastSeenAt: Timestamp | null;
  expiresAt: Timestamp;
}

export interface SecretCard {
  cardId: string;
  value: number;
}

export interface SecretDoc {
  roundId: number;
  cards: SecretCard[];
  expiresAt: Timestamp;
}

export interface TopicDoc {
  id: string;
  text: string;
  used: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  expiresAt: Timestamp;
}