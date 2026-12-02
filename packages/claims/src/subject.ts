// hasAppSubject(): is this sentence about the person's app (or the work done on it), as opposed to their
// screen, their editor or the checking process? A built-in check may only claim such a sentence, and an
// unmatched sentence is only reported as "couldn't check" when it has one.

const APP_WORDS = new RegExp(
  "(?<![\\w'])(?:apps?|applications?|sites?|websites?|web|pages?|routes?|buttons?|links?|tabs?|toggles?|switch(?:es)?|fields?|inputs?|" +
    "menus?|forms?|checkbox(?:es)?|drop-?downs?|modals?|dialogs?|lists?|tables?|cards?|headers?|footers?|navbars?|sidebars?|layouts?|" +
    "styles?|css|tests?|specs?|builds?|bugs?|errors?|crash(?:es)?|logins?|log-?in|sign-?ups?|sign-?in|checkout|endpoints?|apis?|server|" +
    "database|db|components?|features?|tasks?|items?|notes?|users?|accounts?|data|state|refreshe?s?|reloads?|settings|dashboard|" +
    "profile|search|filters?|carts?|orders?|validation|screens? (?:shows?|loads?|renders?)|load(?:s|ed|ing)?|renders?|runs?|running|" +
    "(?:white|blank|black|empty) screen|works?|working|compil(?:e|es|ed)|lint|types?|typecheck|migrations?|schema|redirects?|animations?|theme|dark mode)(?![\\w'])",
  "i",
);

// "I added ...", "We fixed ...": first-person work on the app, even when no app word follows.
const MY_WORK = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(?:i|we)(?:'ve| have)?\s+(?:just\s+|also\s+|now\s+)?(?:added|fixed|created|built|implemented|removed|changed|updated|moved|renamed|refactored|wired|made|replaced|deleted|installed)\b/i;

// The person's own screen and desktop are not the app.
const THEIR_SCREEN = /\byour (?:screen|desktop|display|monitor|editor|terminal|dock)\b|\bthe (?:bottom|top)[- ](?:right|left) corner\b/i;

/** `clean` is a sentence with markdown removed. */
export function hasAppSubject(clean: string): boolean {
  if (MY_WORK.test(clean)) return true;
  const withoutScreen = clean.replace(THEIR_SCREEN, " ");
  return APP_WORDS.test(withoutScreen) || /^(?:(?:done|ok|okay)[!,.]?\s+)?(?:it|everything)\b/i.test(withoutScreen);
}
