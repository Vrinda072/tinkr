// Public entry point for @tinkr/claims. Apps import only from here.

export { fromText, fromTranscript, fromKiroSession, sayTextOfLastTurn } from "./readers.js";
export { sentences, stripMarkdown } from "./sentences.js";
export type { Sentence } from "./sentences.js";
export { isAssertive, whyNotAssertive } from "./assertive.js";
export { loadLibrary, parseLibrary, matchEntry, fillPlaceholders } from "./library.js";
export type { Library, LibraryEntry } from "./library.js";
export { extractClaims, unmatchedToClaims, looksLikeCompletionClaim } from "./extract.js";
export type { Extracted } from "./extract.js";
export { clauses } from "./clauses.js";
export { hasAppSubject } from "./subject.js";
export { saysDone } from "./done.js";
export { SAVED_PATH, SAVED_MAX_DAYS, daysBetween, isRecent, emptySaved, loadSaved, writeSaved, savedToClaims, updateSaved, markRegressions } from "./saved.js";
export type { SavedCheck, SavedFile } from "./saved.js";
export { truthScoreLine, claimLines, couldntCheckNote } from "./report-lines.js";
