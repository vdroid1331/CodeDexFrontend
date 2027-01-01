import Icon from "../../../components/Icon";
import { type EditorSettings, FONT_SIZES, TAB_SIZES, THEMES } from "../../../hooks/useEditorSettings";
import useMenu from "../../../hooks/useMenu";

type SettingsMenuProps = { settings: EditorSettings; onChange: (changes: Partial<EditorSettings>) => void };

function SettingsMenu({ settings, onChange }: SettingsMenuProps) {
  const { isOpen, setIsOpen, root } = useMenu();

  return (
    <div ref={root} className="relative">
      <button
        className="ws-icon-button"
        title="Editor settings"
        aria-label="Editor settings"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name="settings" />
      </button>
      {isOpen && (
        <div className="ws-menu" role="group" aria-label="Editor settings">
          <label>
            Theme
            <select className="ws-select" value={settings.theme} onChange={(e) => onChange({ theme: e.target.value })}>
              {THEMES.map(({ value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Font size
            <select className="ws-select" value={settings.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>
              {FONT_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} px
                </option>
              ))}
            </select>
          </label>
          <label>
            Tab size
            <select className="ws-select" value={settings.tabSize} onChange={(e) => onChange({ tabSize: Number(e.target.value) })}>
              {TAB_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} spaces
                </option>
              ))}
            </select>
          </label>
          <label>
            Wrap long lines
            <input type="checkbox" checked={settings.wordWrap} onChange={(e) => onChange({ wordWrap: e.target.checked })} />
          </label>
          <label>
            Scope lines
            <input type="checkbox" checked={settings.scopeLines} onChange={(e) => onChange({ scopeLines: e.target.checked })} />
          </label>
        </div>
      )}
    </div>
  );
}

export default SettingsMenu;
