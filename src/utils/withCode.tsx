/** For a line of plain text: what is between `backticks` is shown as code. */
const withCode = (text: string) => text.split(/`([^`]+)`/).map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part));

export default withCode;
