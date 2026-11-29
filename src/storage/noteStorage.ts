import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTES_KEY = '@notes_app:notes';

export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateNoteInput = Pick<Note, 'title' | 'body'>;
export type UpdateNoteInput = Partial<CreateNoteInput>;

const toTimestamp = (isoString: string): number => {
  const ts = Date.parse(isoString);
  return Number.isNaN(ts) ? 0 : ts;
};

const sortNotesByUpdatedDesc = (notes: Note[]): Note[] =>
  [...notes].sort((a, b) => toTimestamp(b.updatedAt) - toTimestamp(a.updatedAt));

const parseNotesJson = (raw: string | null): Note[] => {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn('Stored notes payload is not an array; resetting to empty list.');
      return [];
    }
    return parsed as Note[];
  } catch (error) {
    console.error('Error parsing stored notes:', error);
    return [];
  }
};

// Reads raw notes without sorting when only a single item or mutation is needed.
const readRawNotes = async (): Promise<Note[]> => {
  try {
    const raw = await AsyncStorage.getItem(NOTES_KEY);
    return parseNotesJson(raw);
  } catch (error) {
    console.error('Error reading notes from storage:', error);
    return [];
  }
};

const writeRawNotes = async (notes: Note[]): Promise<boolean> => {
  try {
    await AsyncStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    return true;
  } catch (error) {
    console.error('Error writing notes to storage:', error);
    return false;
  }
};

const generateNoteId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const getAllNotes = async (): Promise<Note[]> => {
  const notes = await readRawNotes();
  return sortNotesByUpdatedDesc(notes);
};

export const getNoteById = async (id: string): Promise<Note | undefined> => {
  const notes = await readRawNotes();
  return notes.find((note) => note.id === id);
};

export const saveNote = async (input: CreateNoteInput): Promise<Note | undefined> => {
  const notes = await readRawNotes();
  const now = new Date().toISOString();

  const newNote: Note = {
    id: generateNoteId(),
    title: input.title,
    body: input.body,
    createdAt: now,
    updatedAt: now,
  };

  // Prepending keeps newly created notes near the top even before sorting.
  const wrote = await writeRawNotes([newNote, ...notes]);
  return wrote ? newNote : undefined;
};

export const updateNote = async (
  id: string,
  updates: UpdateNoteInput
): Promise<Note | undefined> => {
  const notes = await readRawNotes();
  let updatedNote: Note | undefined;
  const now = new Date().toISOString();

  const nextNotes = notes.map((note) => {
    if (note.id !== id) return note;
    updatedNote = {
      ...note,
      ...updates,
      updatedAt: now,
    };
    return updatedNote;
  });

  if (!updatedNote) return undefined;

  const wrote = await writeRawNotes(nextNotes);
  return wrote ? updatedNote : undefined;
};

export const deleteNote = async (id: string): Promise<boolean> => {
  const notes = await readRawNotes();
  const filtered = notes.filter((note) => note.id !== id);

  if (filtered.length === notes.length) return false;

  return writeRawNotes(filtered);
};
