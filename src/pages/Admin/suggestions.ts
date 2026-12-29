import type { TestGenerator } from "codedex-shared/contracts";

export type Suggestion = TestGenerator & { isSample: boolean; isChosen: boolean };

/** The first ones can become samples. */
export const toSuggestions = (tests: TestGenerator[], samples = 0): Suggestion[] => tests.map((test, i) => ({ ...test, isSample: i < samples, isChosen: true }));
/** What the service gets. */
export const toGenerators = (items: Suggestion[]) => items.filter(({ isChosen, code }) => isChosen && code.trim()).map(({ purpose, code, isSample }) => ({ purpose, code, isSample }));
