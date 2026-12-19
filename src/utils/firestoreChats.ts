import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ChatThread } from '../types/brief';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `chat-${Date.now()}`;
}

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return fallbackIso;
}

export function subscribeUserChats(
  uid: string,
  onChats: (chats: ChatThread[]) => void,
): () => void {
  const path = `users/${uid}/chats`;
  const q = query(collection(db, 'users', uid, 'chats'), orderBy('updatedAt', 'desc'), limit(40));

  return onSnapshot(
    q,
    (snap) => {
      const list: ChatThread[] = [];
      const fallback = new Date().toISOString();
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          id: docSnap.id,
          ownerId: typeof d.ownerId === 'string' ? d.ownerId : uid,
          title: typeof d.title === 'string' ? d.title : 'Untitled Chat',
          briefId: typeof d.briefId === 'string' ? d.briefId : '',
          messages: Array.isArray(d.messages) ? (d.messages as ChatThread['messages']) : [],
          createdAt: timestampToIso(d.createdAt, fallback),
          updatedAt: timestampToIso(d.updatedAt, fallback),
        });
      });
      onChats(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function saveChatThreadToFirestore(thread: ChatThread, uid: string): Promise<ChatThread> {
  const safeId = sanitizeId(thread.id);
  const safeBriefId = sanitizeId(thread.briefId || `brief-${Date.now()}`);
  const path = `users/${uid}/chats/${safeId}`;
  const ref = doc(db, 'users', uid, 'chats', safeId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const sanitizedMessages = thread.messages.slice(-50).map((m) => ({
    id: m.id,
    role: m.role === 'briefready' ? 'briefready' : 'client',
    text: m.text.slice(0, 4000),
    timestamp: m.timestamp,
    ...(m.summary ? { summary: m.summary.slice(0, 200) } : {}),
  }));

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        title: (thread.title || 'Project Chat').slice(0, 200),
        briefId: safeBriefId,
        messages: sanitizedMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        title: (thread.title || 'Project Chat').slice(0, 200),
        briefId: safeBriefId,
        messages: sanitizedMessages,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return {
    ...thread,
    id: safeId,
    briefId: safeBriefId,
    ownerId: uid,
  };
}

export async function deleteChatThreadFromFirestore(uid: string, chatId: string): Promise<void> {
  const safeId = sanitizeId(chatId);
  const path = `users/${uid}/chats/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chats', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
