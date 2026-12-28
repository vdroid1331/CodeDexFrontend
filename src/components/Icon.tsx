const PATHS = {
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5",
  description: "M6 3h9l4 4v14H6zM9 11h7M9 15h7",
  editorial: "M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14",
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
