import { KeyboardEvent } from "react";

import Icon, { IconName } from "../../../components/Icon";

type TabsProps<T extends string> = {
  label: string;
  tabs: { id: T; name: string; icon: IconName }[];
  active: T;
  onChange: (id: T) => void;
};

function Tabs<T extends string>({ label, tabs, active, onChange }: TabsProps<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    const index = (tabs.findIndex(({ id }) => id === active) + step + tabs.length) % tabs.length;
    onChange(tabs[index].id);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[index]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className="ws-tabs" onKeyDown={onKeyDown}>
      {tabs.map(({ id, name, icon }) => (
        <button
          key={id}
          role="tab"
          aria-selected={id === active}
          tabIndex={id === active ? 0 : -1}
          className="ws-tab"
          onClick={() => onChange(id)}
        >
          <Icon name={icon} />
          {name}
        </button>
      ))}
    </div>
  );
}

export default Tabs;
