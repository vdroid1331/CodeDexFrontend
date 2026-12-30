/** The first letter of a name. Everyone keeps their color. */
function Avatar({ name, isLarge }: { name: string; isLarge?: boolean }) {
  const hue = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7);
  return (
    <span className={`avatar-letter ${isLarge ? "h-10 w-10 text-lg" : "h-7 w-7 text-xs"}`} style={{ "--hue": hue } as React.CSSProperties} aria-hidden="true">
      {name[0]}
    </span>
  );
}

export default Avatar;
