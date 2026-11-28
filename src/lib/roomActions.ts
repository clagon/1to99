// ※ createRoom, joinRoom, updateRoomSettings, selectCurrentTopic,
//    addTopicsBulk, deleteTopic, toggleTopicUsed, updateCardHint, backToLobby は
//    status: "lobby" | "playing" | "revealing" | "result" に合わせて初期値・リセット値を更新します。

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

export async function toggleReady(roomId: string, uid: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "playing") return;

    const exists = room.readyUids.includes(uid);
    const nextReady = exists
      ? room.readyUids.filter((id) => id !== uid)
      : [...room.readyUids, uid];

    tx.update(roomRef, {
      readyUids: nextReady,
      expiresAt: getExpiresAt(),
    });
  });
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

export async function revealNextCard(roomId: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.status !== "revealing") return;

    const nextIndex = room.revealedCards.length;
    const target = room.stagedCards[nextIndex];
    if (!target) return;

    const prevRevealed = room.revealedCards[nextIndex - 1];
    const isMistake = prevRevealed ? target.value < prevRevealed.value : false;
    const lifeDecremented = isMistake && room.life > 0;
    const nextLife = lifeDecremented ? room.life - 1 : room.life;
    const nextIsDefeated = room.isDefeated || nextLife === 0;

    const revealedItem: RevealedCard = {
      ...target,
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

export async function undoLastReveal(roomId: string): Promise<void> {
  const roomRef = doc(db, "rooms", roomId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as RoomDoc;
    if (room.revealedCards.length === 0) return;

    const last = room.revealedCards[room.revealedCards.length - 1];
    const nextRevealed = room.revealedCards.slice(0, -1);
    const nextLife = last.lifeDecremented ? room.life + 1 : room.life;

    tx.update(roomRef, {
      revealedCards: nextRevealed,
      life: nextLife,
      isDefeated: nextLife === 0,
      status: "revealing",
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