import { LANGUAGE_INFO, LANGUAGES } from "codedex-shared/contracts";

// `value` is what the judge calls the language, `editorMode` is what the classic Ace editor
// calls it, and `monacoLanguage` is what the Monaco editor calls it
const Languages = LANGUAGES.map((value) => {
  const { name, ace, monaco } = LANGUAGE_INFO[value];
  return { languageName: name, value, editorMode: ace, monacoLanguage: monaco };
});

export default Languages;
