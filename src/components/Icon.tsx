const PATHS = {
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5",
  description: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  editorial: "M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  history: "M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5",
  testcase: "M4 4h16v16H4zM8 12l3 3 5-6",
  result: "M5 21V4M5 5h13l-3 4 3 4H5",
  reset: "M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  collapse: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
  run: "M7 4.5v15l12-7.5z",
  submit: "M12 16V5M7 9.5L12 4.5l5 5M5 19.5h14",
  back: "M14 6l-6 6 6 6",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  solved: "M5 12.5l4.5 4.5L19 7.5",
  edit: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19z",
  bookmark: "M7 4h10v16l-5-4-5 4z",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  flame: "M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-6 1-10z",
  badge: "M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14L7 21l5-2.5L17 21l-1.5-7",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4",
  day: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  comment: "M4 5h16v11H10l-4 4v-4H4z",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
  remove: "M6 6l12 12M18 6L6 18",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 2.5-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2.3.8 3.5 2.6 3.5 5.5",
  briefcase: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  money: "M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6.5 12h.01M17.5 12h.01",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  megaphone: "M4 10v4h3l9 4V6l-9 4zM19 10v4M8 14l1 5h2",
  question: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5h.01",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.5 4.5M16 6h3.5c0 3-1.5 4.5-3.5 4.5M12 14v4M8.5 20h7M12 18v2",
  coin: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5l3.5 4.5-3.5 4.5-3.5-4.5z",
  next: "M10 6l6 6-6 6",
  shuffle: "M4 7h3c5 0 5 10 10 10h3M4 17h3c1.8 0 3-1.3 3.9-3M13.1 10c.9-1.7 2.1-3 3.9-3h3M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5",
  sort: "M8 19V5M4.5 8.5L8 5l3.5 3.5M16 5v14M12.5 15.5L16 19l3.5-3.5",
  filter: "M4 5h16l-6 7.5V19l-4-2v-4.5z",
  open: "M13 4h7v7M20 4l-9 9M18 14v6H4V6h6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
};

export type IconName = keyof typeof PATHS;

function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" className="ws-icon" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export default Icon;
