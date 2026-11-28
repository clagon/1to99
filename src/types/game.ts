import type { Timestamp } from "firebase/firestore";

export type RoomStatus = "lobby" | "playing" | "result";
export type PlayerRole = "player" | "spectator" | "kicked";

export interface RoomSettings {
  cardsPerPlayer: number;
  maxLife: number;
}

export interface PlayedCard {
  cardId: string;
  uid: string;
  playerName: string;
  value: number;
  hint: string;
  isMistake: boolean;
  lifeDecremented: boolean;
  playedAt: number;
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
  playedCards: PlayedCard[];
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
