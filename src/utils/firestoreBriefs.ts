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
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { BriefComment, BriefDraft } from '../types/brief';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `brief-${Date.now()}`;
}

function timestampToIso(value: unknown, fallbackIso: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return fallbackIso;
}

function docToBrief(data: Record<string, unknown>, id: string): BriefDraft {
  const fallbackIso = new Date().toISOString();
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : undefined,
    title: typeof data.title === 'string' ? data.title : 'Draft Project Brief',
    originalRequest: typeof data.originalRequest === 'string' ? data.originalRequest : '',
    engine: data.engine === 'gemini' ? 'gemini' : 'local',
    priority: data.priority === 'high' || data.priority === 'low' ? data.priority : 'medium',
    templateId: typeof data.templateId === 'string' ? data.templateId : 'none',
    collaboratorEmails: Array.isArray(data.collaboratorEmails) ? (data.collaboratorEmails as string[]) : [],
    confirmed: Array.isArray(data.confirmed) ? (data.confirmed as BriefDraft['confirmed']) : [],
    unclear: Array.isArray(data.unclear) ? (data.unclear as BriefDraft['unclear']) : [],
    missing: Array.isArray(data.missing) ? (data.missing as BriefDraft['missing']) : [],
    deliverables: Array.isArray(data.deliverables) ? (data.deliverables as BriefDraft['deliverables']) : [],
    questions: Array.isArray(data.questions) ? (data.questions as BriefDraft['questions']) : [],
    researchFindings: Array.isArray(data.researchFindings) ? (data.researchFindings as BriefDraft['researchFindings']) : [],
    discoverySuggestions: Array.isArray(data.discoverySuggestions)
      ? (data.discoverySuggestions as BriefDraft['discoverySuggestions'])
      : [],
    createdAt: timestampToIso(data.createdAt, fallbackIso),
    updatedAt: timestampToIso(data.updatedAt, fallbackIso),
  };
}

export function subscribeUserBriefs(
  uid: string,
  email: string | null | undefined,
  onBriefs: (briefs: BriefDraft[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const ownedMap = new Map<string, BriefDraft>();
  const sharedMap = new Map<string, BriefDraft>();

  const emitMerged = () => {
    const combined = new Map<string, BriefDraft>();
    for (const [id, b] of sharedMap) combined.set(id, b);
    for (const [id, b] of ownedMap) combined.set(id, b);
    const sorted = Array.from(combined.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    onBriefs(sorted);
  };

  const ownedQuery = query(
    collection(db, 'briefs'),
    where('ownerId', '==', uid),
    limit(30),
  );

  const unsubOwned = onSnapshot(
    ownedQuery,
    (snap) => {
      ownedMap.clear();
      snap.forEach((docSnap) => {
        ownedMap.set(docSnap.id, docToBrief(docSnap.data() as Record<string, unknown>, docSnap.id));
      });
      emitMerged();
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'briefs');
    },
  );

  let unsubShared = () => {};
  const normalizedEmail = email?.trim().toLowerCase();
  if (normalizedEmail) {
    const sharedQuery = query(
      collection(db, 'briefs'),
      where('collaboratorEmails', 'array-contains', normalizedEmail),
      limit(20),
    );
    unsubShared = onSnapshot(
      sharedQuery,
      (snap) => {
        sharedMap.clear();
        snap.forEach((docSnap) => {
          sharedMap.set(docSnap.id, docToBrief(docSnap.data() as Record<string, unknown>, docSnap.id));
        });
        emitMerged();
      },
      (error) => {
        if (onError) onError(error);
        handleFirestoreError(error, OperationType.LIST, 'briefs');
      },
    );
  }

  return () => {
    unsubOwned();
    unsubShared();
  };
}

export async function saveBriefToFirestore(
  brief: BriefDraft,
  uid: string,
  userEmail: string,
): Promise<BriefDraft> {
  const safeId = sanitizeId(brief.id);
  const path = `briefs/${safeId}`;
  const ref = doc(db, 'briefs', safeId);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const normalizedCollabs = Array.from(
    new Set(
      (brief.collaboratorEmails ?? [])
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length >= 3 && e.length <= 254 && e !== userEmail.trim().toLowerCase()),
    ),
  ).slice(0, 10);

  if (!snap.exists()) {
    const createPayload = {
      id: safeId,
      ownerId: uid,
      ownerEmail: userEmail.trim().toLowerCase().slice(0, 254),
      title: (brief.title || 'Draft Project Brief').slice(0, 200),
      originalRequest: brief.originalRequest.slice(0, 10000),
      engine: brief.engine,
      priority: brief.priority,
      templateId: (brief.templateId || 'none').slice(0, 64),
      collaboratorEmails: normalizedCollabs,
      confirmed: brief.confirmed.slice(0, 50),
      unclear: brief.unclear.slice(0, 50),
      missing: brief.missing.slice(0, 50),
      deliverables: brief.deliverables.slice(0, 50),
      questions: brief.questions.slice(0, 50),
      researchFindings: brief.researchFindings.slice(0, 25),
      discoverySuggestions: brief.discoverySuggestions.slice(0, 25),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(ref, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return {
      ...brief,
      id: safeId,
      ownerId: uid,
      ownerEmail: createPayload.ownerEmail,
      collaboratorEmails: normalizedCollabs,
    };
  }

  const existingData = snap.data() as Record<string, unknown>;
  const isOwner = existingData.ownerId === uid;

  if (isOwner) {
    const updatePayload = {
      title: (brief.title || 'Draft Project Brief').slice(0, 200),
      originalRequest: brief.originalRequest.slice(0, 10000),
      engine: brief.engine,
      priority: brief.priority,
      templateId: (brief.templateId || 'none').slice(0, 64),
      collaboratorEmails: normalizedCollabs,
      confirmed: brief.confirmed.slice(0, 50),
      unclear: brief.unclear.slice(0, 50),
      missing: brief.missing.slice(0, 50),
      deliverables: brief.deliverables.slice(0, 50),
      questions: brief.questions.slice(0, 50),
      researchFindings: brief.researchFindings.slice(0, 25),
      discoverySuggestions: brief.discoverySuggestions.slice(0, 25),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    // Collaborators are authorized by firestore.rules to update deliverables & questions only
    try {
      await updateDoc(ref, {
        deliverables: brief.deliverables.slice(0, 50),
        questions: brief.questions.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return {
    ...brief,
    id: safeId,
    collaboratorEmails: normalizedCollabs,
  };
}

export async function deleteBriefFromFirestore(briefId: string): Promise<void> {
  const safeId = sanitizeId(briefId);
  const path = `briefs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'briefs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBriefComments(
  briefId: string,
  onComments: (comments: BriefComment[]) => void,
): () => void {
  const safeId = sanitizeId(briefId);
  const commentsPath = `briefs/${safeId}/comments`;
  const q = query(collection(db, 'briefs', safeId, 'comments'), orderBy('createdAt', 'asc'), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const list: BriefComment[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          id: docSnap.id,
          briefId: safeId,
          authorUid: typeof d.authorUid === 'string' ? d.authorUid : '',
          authorName: typeof d.authorName === 'string' ? d.authorName : 'Team Member',
          authorEmail: typeof d.authorEmail === 'string' ? d.authorEmail : '',
          sectionTag: (d.sectionTag as BriefComment['sectionTag']) || 'General',
          body: typeof d.body === 'string' ? d.body : '',
          createdAt: timestampToIso(d.createdAt, new Date().toISOString()),
        });
      });
      onComments(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, commentsPath);
    },
  );
}

export async function addBriefComment(params: {
  briefId: string;
  authorUid: string;
  authorName: string;
  authorEmail: string;
  sectionTag: BriefComment['sectionTag'];
  body: string;
}): Promise<void> {
  const safeBriefId = sanitizeId(params.briefId);
  const commentId = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `briefs/${safeBriefId}/comments/${commentId}`;

  try {
    await setDoc(doc(db, 'briefs', safeBriefId, 'comments', commentId), {
      id: commentId,
      briefId: safeBriefId,
      authorUid: params.authorUid,
      authorName: params.authorName.trim().slice(0, 120) || 'Team Member',
      authorEmail: params.authorEmail.trim().toLowerCase().slice(0, 254),
      sectionTag: params.sectionTag,
      body: params.body.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBriefComment(briefId: string, commentId: string): Promise<void> {
  const safeBriefId = sanitizeId(briefId);
  const safeCommentId = sanitizeId(commentId);
  const path = `briefs/${safeBriefId}/comments/${safeCommentId}`;
  try {
    await deleteDoc(doc(db, 'briefs', safeBriefId, 'comments', safeCommentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
