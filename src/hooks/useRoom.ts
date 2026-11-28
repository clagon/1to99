"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { PlayerDoc, RoomDoc, SecretDoc, TopicDoc } from "@/types/game";

export function useRoom(roomId: string, uid: string | null) {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [topics, setTopics] = useState<TopicDoc[]>([]);
  const [secret, setSecret] = useState<SecretDoc | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roomId || !uid) return;

    const unsubRoom = onSnapshot(doc(db, "rooms", roomId), (snap) => {
      if (!snap.exists()) {
        setRoom(null);
        setNotFound(true);
      } else {
        setRoom(snap.data() as RoomDoc);
        setNotFound(false);
      }
      setLoading(false);
    });

    const unsubPlayers = onSnapshot(
      query(collection(db, "rooms", roomId, "players"), orderBy("joinedAt", "asc")),
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data() as PlayerDoc));
      }
    );

    const unsubTopics = onSnapshot(
      query(collection(db, "rooms", roomId, "topics"), orderBy("createdAt", "desc")),
      (snap) => {
        setTopics(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TopicDoc, "id">),
          }))
        );
      }
    );

    const unsubSecret = onSnapshot(doc(db, "rooms", roomId, "secrets", uid), (snap) => {
      setSecret(snap.exists() ? (snap.data() as SecretDoc) : null);
    });

    return () => {
      unsubRoom();
      unsubPlayers();
      unsubTopics();
      unsubSecret();
    };
  }, [roomId, uid]);

  const me = players.find((p) => p.uid === uid) ?? null;
  const isHost = Boolean(room && uid && room.hostUid === uid);

  return { room, players, topics, secret, me, isHost, notFound, loading };
}
