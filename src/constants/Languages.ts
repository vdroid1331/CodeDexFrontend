import type { Language } from "codedex-shared/contracts";

// `value` is what the judge calls the language, `editorMode` is what the classic Ace editor
// calls it, and `monacoLanguage` is what the Monaco editor calls it
const Languages: { languageName: string; value: Language; editorMode: string; monacoLanguage: string }[] = [
  { languageName: "C++", value: "CPP", editorMode: "c_cpp", monacoLanguage: "cpp" },
  { languageName: "Java", value: "JAVA", editorMode: "java", monacoLanguage: "java" },
  { languageName: "Python", value: "PYTHON", editorMode: "python", monacoLanguage: "python" },
];

export default Languages;
