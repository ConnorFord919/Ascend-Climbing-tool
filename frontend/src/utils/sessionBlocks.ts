import type { Block, Session } from "../types/session";

// Applies a change to every list of blocks in the session: the general notes and each climb's.
function mapBlocks(session: Session, change: (blocks: Block[], sessionClimbId: number | null) => Block[]): Session {
  return {
    ...session,
    blocks: change(session.blocks, null),
    climbs: session.climbs.map((entry) => ({ ...entry, blocks: change(entry.blocks, entry.id) })),
  };
}

export function hasBlock(session: Session, blockId: number): boolean {
  return [session, ...session.climbs].some(({ blocks }) => blocks.some((block) => block.id === blockId));
}

export function removeBlock(session: Session, blockId: number): Session {
  return mapBlocks(session, (blocks) => blocks.filter((block) => block.id !== blockId));
}

// Updates a saved block in place, or puts a new or moved one at the end of its section.
export function putBlock(session: Session, saved: Block): Session {
  return mapBlocks(session, (blocks, sessionClimbId) => {
    if (sessionClimbId !== saved.sessionClimbId) {
      return blocks.filter((block) => block.id !== saved.id);
    }
    return blocks.some((block) => block.id === saved.id)
      ? blocks.map((block) => (block.id === saved.id ? saved : block))
      : [...blocks, saved];
  });
}

// Every climb in a session starts with an empty note, so skip those never written in.
export const writtenNotes = (blocks: Block[]): Block[] =>
  blocks.filter((block) => block.type === "photo" || block.text.trim() !== "");
