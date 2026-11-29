import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type {
  PlayerDoc,
  RevealedCard,
  RoomDoc,
  RoomSettings,
  SecretCard,
  StagedCard,
} from "@/types/game";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 0/O/1/I 除外
const TTL_HOURS = 24;

function getExpiresAt(): Timestamp {
  return Timestamp.fromMillis(Date.now() + TTL_HOURS * 60 * 60 * 1000);
}

export function generateRoomCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return code;
}

function shuffleNumbers1To99(): number[] {
  const arr = Array.from({ length: 99 }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeCardId(roundId: number, uid: string, index: number): string {
  return `r${roundId}_${uid.slice(0, 6)}_${index}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function createRoom(uid: string, playerName: string): Promise<string> {
  const trimmedName = playerName.trim() || "プレイヤー";

  for (let attempt = 0; attempt < 5; attempt++) {
    const roomId = generateRoomCode(6);
    const roomRef = doc(db, "rooms", roomId);
    const snap = await getDoc(roomRef);
    if (snap.exists()) continue;

    const expiresAt = getExpiresAt();
    const batch = writeBatch(db);

    batch.set(roomRef, {
      status: "lobby",
      hostUid: uid,
      roundId: 0,
      settings: { cardsPerPlayer: 1, maxLife: 3 },
      currentTopic: "",
      life: 3,
      isDefeated: false,
      activeUids: [],
      activeCardIds: [],
      stagedCards: [],
      revealedCards: [],
      createdAt: serverTimestamp(),
      expiresAt,
    });

    batch.set(doc(db, "rooms", roomId, "players", uid), {
      uid,
      name: trimmedName,
      role: "player",
      cardIds: [],
      hints: {},
      joinedAt: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      expiresAt,
    });

    await batch.commit();
    return roomId;
  }

  throw new Error("ルームコードの生成に失敗しました。もう一度お試しください。");
}

export async function joinRoom(
  roomId: string,
  uid: string,
  playerName: string
): Promise<"joined" | "spectator" | "kicked" | "not_found"> {
  const code = roomId.trim().toUpperCase();
  const roomRef = doc(db, "rooms", code);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) return "not_found";

  const room = roomSnap.data() as RoomDoc;
  const playerRef = doc(db, "rooms", code, "players", uid);
  const existing = await getDoc(playerRef);
  const expiresAt = getExpiresAt();

  if (existing.exists()) {
    const data = existing.data() as PlayerDoc;
    if (data.role === "kicked") return "kicked";
    await updateDoc(playerRef, {
      name: playerName.trim() || data.name,
      lastSeenAt: serverTimestamp(),
      expiresAt,
    });
    return data.role === "spectator" ? "spectator" : "joined";
  }

  const role =
    room.status === "playing" || room.status === "revealing" ? "spectator" : "player";
  await setDoc(playerRef, {
    uid,
    name: playerName.trim() || "プレイヤー",
    role,
    cardIds: [],
    hints: {},
    joinedAt: serverTimestamp(),
    lastSeenAt: serverTimestamp(),
    expiresAt,
  });

  return role === "spectator" ? "spectator" : "joined";
}

export async function checkActiveMembership(roomId: string, uid: string): Promise<boolean> {
  const code = roomId.trim().toUpperCase();
  if (!code) return false;
  const [roomSnap, playerSnap] = await Promise.all([
    getDoc(doc(db, "rooms", code)),
    getDoc(doc(db, "rooms", code, "players", uid)),
  ]);
  if (!roomSnap.exists() || !playerSnap.exists()) return false;
  const player = playerSnap.data() as PlayerDoc;
  return player.role !== "kicked";
}

export async function leaveRoom(roomId: string, uid: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);
  const playerRef = doc(db, "rooms", roomId, "players", uid);

  const playersSnap = await getDocs(
    query(collection(db, "rooms", roomId, "players"), orderBy("joinedAt", "asc"))
  );
  const nextHostCandidate = playersSnap.docs
    .map((d) => d.data() as PlayerDoc)
    .find((p) => p.uid !== uid && p.role !== "kicked");

  await runTransaction(db, async (tx) => {
    const [roomSnap, playerSnap] = await Promise.all([tx.get(roomRef), tx.get(playerRef)]);
    if (!roomSnap.exists()) return;

    const room = roomSnap.data() as RoomDoc;
    const player = playerSnap.exists() ? (playerSnap.data() as PlayerDoc) : null;
    const revealedSet = new Set(room.revealedCards.map((c) => c.cardId));

    const unrevealedOfLeaver = new Set(
      (player?.cardIds ?? []).filter((id) => !revealedSet.has(id))
    );
    const nextActiveUids = (room.activeUids ?? []).filter((id) => id !== uid);
    const nextActiveCardIds = (room.activeCardIds ?? []).filter(
      (id) => !unrevealedOfLeaver.has(id)
    );
    const nextStagedCards =
      room.status === "playing"
        ? room.stagedCards.filter((c) => c.uid !== uid)
        : room.stagedCards;

    if (playerSnap.exists()) {
      tx.delete(playerRef);
    }

    const roomUpdates: Record<string, unknown> = {
      activeUids: nextActiveUids,
      activeCardIds: nextActiveCardIds,
      stagedCards: nextStagedCards,
      expiresAt: getExpiresAt(),
    };

    if (room.hostUid === uid && nextHostCandidate) {
      roomUpdates.hostUid = nextHostCandidate.uid;
    }

    tx.update(roomRef, roomUpdates);
  });
}

export async function updateRoomSettings(roomId: string, settings: RoomSettings): Promise<void> {
  await updateDoc(doc(db, "rooms", roomId), {
    settings: {
      cardsPerPlayer: Math.max(1, Math.min(5, settings.cardsPerPlayer)),
      maxLife: Math.max(1, Math.min(10, settings.maxLife)),
    },
    expiresAt: getExpiresAt(),
  });
}

export async function selectCurrentTopic(roomId: string, topic: string): Promise<void> {
  await updateDoc(doc(db, "rooms", roomId), {
    currentTopic: topic.trim(),
    expiresAt: getExpiresAt(),
  });
}

export async function addTopicsBulk(
  roomId: string,
  uid: string,
  topics: string[]
): Promise<number> {
  if (topics.length === 0) return 0;
  const expiresAt = getExpiresAt();
  const batch = writeBatch(db);
  const colRef = collection(db, "rooms", roomId, "topics");

  topics.slice(0, 50).forEach((text) => {
    const ref = doc(colRef);
    batch.set(ref, {
      text,
      used: false,
      createdBy: uid,
      createdAt: serverTimestamp(),
      expiresAt,
    });
  });

  await batch.commit();
  return Math.min(topics.length, 50);
}

export async function deleteTopic(roomId: string, topicId: string): Promise<void> {
  await deleteDoc(doc(db, "rooms", roomId, "topics", topicId));
}

export async function toggleTopicUsed(
  roomId: string,
  topicId: string,
  used: boolean
): Promise<void> {
  await updateDoc(doc(db, "rooms", roomId, "topics", topicId), {
    used,
    expiresAt: getExpiresAt(),
  });
}

export async function startRound(
  roomId: string,
  room: RoomDoc,
  players: PlayerDoc[],
  selectedTopicId?: string
): Promise<void> {
  const eligible = players.filter((p) => p.role !== "kicked");
  if (eligible.length < 1) {
    throw new Error("参加プレイヤーがいません。");
  }

  const totalCardsNeeded = eligible.length * room.settings.cardsPerPlayer;
  if (totalCardsNeeded > 99) {
    throw new Error("合計配布枚数が99枚を超えています。手札枚数を減らしてください。");
  }

  const deck = shuffleNumbers1To99();
  const nextRoundId = (room.roundId ?? 0) + 1;
  const expiresAt = getExpiresAt();
  const batch = writeBatch(db);

  const activeUids: string[] = [];
  const activeCardIds: string[] = [];
  let cursor = 0;

  for (const player of eligible) {
    const cards: SecretCard[] = [];

    for (let i = 0; i < room.settings.cardsPerPlayer; i++) {
      const cardId = makeCardId(nextRoundId, player.uid, i);
      const value = deck[cursor++];
      cards.push({ cardId, value });
    }

    cards.sort((a, b) => a.value - b.value);
    const cardIds = cards.map((c) => c.cardId);

    activeUids.push(player.uid);
    activeCardIds.push(...cardIds);

    batch.update(doc(db, "rooms", roomId, "players", player.uid), {
      role: "player",
      cardIds,
      hints: {},
      expiresAt,
    });

    batch.set(doc(db, "rooms", roomId, "secrets", player.uid), {
      roundId: nextRoundId,
      cards,
      expiresAt,
    });
  }

  if (selectedTopicId) {
    batch.update(doc(db, "rooms", roomId, "topics", selectedTopicId), {
      used: true,
      expiresAt,
    });
  }

  batch.update(doc(db, "rooms", roomId), {
    status: "playing",
    roundId: nextRoundId,
    life: room.settings.maxLife,
    isDefeated: false,
    activeUids,
    activeCardIds,
    stagedCards: [],
    revealedCards: [],
    expiresAt,
  });

  await batch.commit();
}

export async function updateCardHint(
  roomId: string,
  uid: string,
  cardId: string,
  hint: string
): Promise<void> {
  await updateDoc(doc(db, "rooms", roomId, "players", uid), {
    [`hints.${cardId}`]: hint.slice(0, 60),
    lastSeenAt: serverTimestamp(),
    expiresAt: getExpiresAt(),
  });
}

export async function stageCard(params: {
  roomId: string;
  uid: string;
  playerName: string;
  cardId: string;
  value: number;
  hint: string;
}): Promise<void> {
  const { roomId, uid, playerName, cardId, value, hint } = params;
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing") return;
    if (room.stagedCards.some((c) => c.cardId === cardId)) return;

    const item: StagedCard = {
      cardId,
      uid,
      playerName,
      value,
      hint: hint.trim(),
      stagedAt: Date.now(),
    };

    tx.update(roomRef, {
      stagedCards: [...room.stagedCards, item],
      expiresAt: getExpiresAt(),
    });
  });
}

export async function unstageCard(roomId: string, cardId: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing") return;

    tx.update(roomRef, {
      stagedCards: room.stagedCards.filter((c) => c.cardId !== cardId),
      expiresAt: getExpiresAt(),
    });
  });
}

export async function reorderStagedCard(
  roomId: string,
  fromIndex: number,
  direction: -1 | 1
): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing") return;

    const toIndex = fromIndex + direction;
    if (fromIndex < 0 || toIndex < 0 || toIndex >= room.stagedCards.length) return;

    const next = [...room.stagedCards];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    tx.update(roomRef, {
      stagedCards: next,
      expiresAt: getExpiresAt(),
    });
  });
}

export async function setStagedCardsOrder(
  roomId: string,
  orderedCardIds: string[]
): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing") return;

    const byId = new Map(room.stagedCards.map((c) => [c.cardId, c]));
    const next: StagedCard[] = [];
    const seen = new Set<string>();

    for (const id of orderedCardIds) {
      const card = byId.get(id);
      if (card && !seen.has(id)) {
        next.push(card);
        seen.add(id);
      }
    }
    for (const card of room.stagedCards) {
      if (!seen.has(card.cardId)) {
        next.push(card);
      }
    }

    tx.update(roomRef, {
      stagedCards: next,
      expiresAt: getExpiresAt(),
    });
  });
}

function getLisLength(values: number[]): number {
  const tails: number[] = [];
  for (const v of values) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < v) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    tails[lo] = v;
  }
  return tails.length;
}

/**
 * 開く順番に依存しないミス判定（LISベース）。
 * 既オープンカード列の最小ズレ枚数（開いた枚数 - 最長増加部分列の長さ）が
 * 今回のオープンで増えたときのみ MISS とみなす。
 */
export function isRevealContradiction(
  stagedCards: StagedCard[],
  revealedCards: RevealedCard[],
  targetIndex: number,
  targetValue: number
): boolean {
  const stagedIndexById = new Map(stagedCards.map((c, idx) => [c.cardId, idx]));
  const beforeEntries: Array<{ idx: number; value: number }> = [];

  for (const revealed of revealedCards) {
    const rIdx = revealed.stagedIndex ?? stagedIndexById.get(revealed.cardId) ?? -1;
    if (rIdx >= 0) {
      beforeEntries.push({ idx: rIdx, value: revealed.value });
    }
  }

  beforeEntries.sort((a, b) => a.idx - b.idx);
  const beforeValues = beforeEntries.map((e) => e.value);
  const beforeMisplaced = beforeValues.length - getLisLength(beforeValues);

  const afterEntries = [...beforeEntries, { idx: targetIndex, value: targetValue }];
  afterEntries.sort((a, b) => a.idx - b.idx);
  const afterValues = afterEntries.map((e) => e.value);
  const afterMisplaced = afterValues.length - getLisLength(afterValues);

  return afterMisplaced > beforeMisplaced;
}

export async function beginReveal(roomId: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing" || room.stagedCards.length === 0) return;

    tx.update(roomRef, {
      status: "revealing",
      revealedCards: [],
      expiresAt: getExpiresAt(),
    });
  });
}

export async function revealCard(
  roomId: string,
  cardId: string,
  actorUid: string
): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "revealing") return;

    const targetIndex = room.stagedCards.findIndex((c) => c.cardId === cardId);
    if (targetIndex < 0) return;
    const target = room.stagedCards[targetIndex];

    // 本人またはホストのみオープン可能
    if (actorUid !== target.uid && actorUid !== room.hostUid) return;
    if (room.revealedCards.some((c) => c.cardId === cardId)) return;

    const isMistake = isRevealContradiction(
      room.stagedCards,
      room.revealedCards,
      targetIndex,
      target.value
    );

    const lifeDecremented = isMistake && room.life > 0;
    const nextLife = lifeDecremented ? room.life - 1 : room.life;
    const nextIsDefeated = room.isDefeated || nextLife === 0;

    const revealedItem: RevealedCard = {
      ...target,
      stagedIndex: targetIndex,
      isMistake,
      lifeDecremented,
      revealedAt: Date.now(),
    };

    const nextRevealed = [...room.revealedCards, revealedItem];
    const finishedAll = nextRevealed.length >= room.stagedCards.length;

    tx.update(roomRef, {
      revealedCards: nextRevealed,
      life: nextLife,
      isDefeated: nextIsDefeated,
      status: finishedAll ? "result" : "revealing",
      expiresAt: getExpiresAt(),
    });
  });
}

export async function transferHost(roomId: string, newHostUid: string): Promise<void> {
  await updateDoc(doc(db, "rooms", roomId), {
    hostUid: newHostUid,
    expiresAt: getExpiresAt(),
  });
}

export async function kickPlayer(roomId: string, targetUid: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);
  const playerRef = doc(db, "rooms", roomId, "players", targetUid);

  await runTransaction(db, async (tx) => {
    const [roomSnap, playerSnap] = await Promise.all([tx.get(roomRef), tx.get(playerRef)]);
    if (!roomSnap.exists() || !playerSnap.exists()) return;

    const room = roomSnap.data() as RoomDoc;
    const player = playerSnap.data() as PlayerDoc;
    const revealedSet = new Set(room.revealedCards.map((c) => c.cardId));

    const unrevealedOfTarget = new Set(
      (player.cardIds ?? []).filter((id) => !revealedSet.has(id))
    );
    const nextActiveUids = (room.activeUids ?? []).filter((id) => id !== targetUid);
    const nextActiveCardIds = (room.activeCardIds ?? []).filter(
      (id) => !unrevealedOfTarget.has(id)
    );
    const nextStagedCards =
      room.status === "playing"
        ? room.stagedCards.filter((c) => c.uid !== targetUid)
        : room.stagedCards;

    tx.update(playerRef, {
      role: "kicked",
      expiresAt: getExpiresAt(),
    });

    tx.update(roomRef, {
      activeUids: nextActiveUids,
      activeCardIds: nextActiveCardIds,
      stagedCards: nextStagedCards,
      expiresAt: getExpiresAt(),
    });
  });
}

export async function backToLobby(roomId: string): Promise<void> {
  const playersSnap = await getDocs(collection(db, "rooms", roomId, "players"));
  const expiresAt = getExpiresAt();
  const batch = writeBatch(db);

  playersSnap.forEach((docSnap) => {
    const p = docSnap.data() as PlayerDoc;
    if (p.role === "spectator") {
      batch.update(docSnap.ref, { role: "player", expiresAt });
    }
  });

  batch.update(doc(db, "rooms", roomId), {
    status: "lobby",
    stagedCards: [],
    revealedCards: [],
    expiresAt,
  });

  await batch.commit();
}