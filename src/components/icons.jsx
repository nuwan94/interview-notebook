// The notebook's own icon set: one 24x24 grid, round 1.75 strokes, drawn for this project (no icon library).
// Every icon takes the usual props: size (default 1em), className, color, strokeWidth and any other SVG attribute.

const make = (paths) =>
  function Icon({ size = '1em', color = 'currentColor', strokeWidth = 1.75, children, ...rest }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...rest}
      >
        {paths}
        {children}
      </svg>
    );
  };

const dot = (cx, cy, r = 1.25) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

// ---- controls ----
export const IcPlay = make(<path d="M8 5.2v13.6a.6.6 0 0 0 .9.5l10.6-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5z" />);
export const IcPause = make(<path d="M8.5 5v14M15.5 5v14" strokeWidth="2.6" />);
export const IcSquare = make(<rect x="6" y="6" width="12" height="12" rx="2.2" />);
export const IcSkipBack = make(<path d="M18 5.6v12.8a.5.5 0 0 1-.8.4L9 12.4a.5.5 0 0 1 0-.8l8.2-6.4a.5.5 0 0 1 .8.4zM6 5v14" />);
export const IcSkipForward = make(<path d="M6 5.6v12.8a.5.5 0 0 0 .8.4L15 12.4a.5.5 0 0 0 0-.8L6.8 5.2a.5.5 0 0 0-.8.4zM18 5v14" />);
export const IcRotateCcw = make(<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5L4.5 8.8M4.5 4v4.8h4.8" />);
export const IcMaximize2 = make(<path d="M14.5 4H20v5.5M9.5 20H4v-5.5M20 4l-6.5 6.5M4 20l6.5-6.5" />);
export const IcMinimize2 = make(<path d="M4 14.5h5.5V20M20 9.5h-5.5V4M9.5 14.5L3.5 20.5M14.5 9.5l6-6" />);
export const IcGripVertical = make([dot(9, 6), dot(15, 6), dot(9, 12), dot(15, 12), dot(9, 18), dot(15, 18)]);
export const IcEllipsis = make([dot(5.5, 12, 1.5), dot(12, 12, 1.5), dot(18.5, 12, 1.5)]);
export const IcX = make(<path d="M6 6l12 12M18 6L6 18" />);
export const IcCheck = make(<path d="M5 12.8l4.4 4.4L19 7.4" />);
export const IcArrowRight = make(<path d="M4.5 12h15M13.5 6l6 6-6 6" />);
export const IcArrowUp = make(<path d="M12 19.5v-15M6 10.5l6-6 6 6" />);
export const IcChevronDown = make(<path d="M6 9.5l6 6 6-6" />);

// ---- chrome ----
export const IcMenu = make(<path d="M4 7h16M4 12h16M4 17h16" />);
export const IcSearch = make(<><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.6 15.6l4.4 4.4" /></>);
export const IcListTree = make(<path d="M4 6h2.5M4 12h2.5M4 18h2.5M10 6h10M10 12h10M10 18h7" />);
export const IcLink = make(<path d="M10.2 13.8a4.2 4.2 0 0 0 5.9 0l3-3a4.2 4.2 0 0 0-5.9-5.9l-1.1 1.1M13.8 10.2a4.2 4.2 0 0 0-5.9 0l-3 3a4.2 4.2 0 0 0 5.9 5.9l1.1-1.1" />);
export const IcVolume2 = make(<path d="M4 9.6h3.4L12 5.6v12.8l-4.6-4H4zM15.8 9.2a4.2 4.2 0 0 1 0 5.6M18.6 6.6a8 8 0 0 1 0 10.8" />);
export const IcTimer = make(<><circle cx="12" cy="13.5" r="7.2" /><path d="M12 13.5V9.6M9.5 3.5h5" /></>);
export const IcSun = make(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></>);
export const IcMoon = make(<path d="M19.8 14.6A8 8 0 0 1 9.4 4.2a8 8 0 1 0 10.4 10.4z" />);
export const IcGlobe = make(<><circle cx="12" cy="12" r="8.6" /><path d="M3.4 12h17.2M12 3.4c2.8 2.6 2.8 14.6 0 17.2M12 3.4c-2.8 2.6-2.8 14.6 0 17.2" /></>);
export const IcGithub = make(<path d="M9 19c-4 1.3-4-2-6-2.5m12 4.5v-3.1a2.7 2.7 0 0 0-.8-2.1c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.7 11.7 0 0 0-6 0C6.5 2.6 5.5 2.9 5.5 2.9a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.3c0 4.6 2.8 5.7 5.5 6a2.7 2.7 0 0 0-.8 2.1V21" />);
export const IcAccessibility = make(<><circle cx="12" cy="4.6" r="1.9" /><path d="M4.5 8.6l7.5 1.6 7.5-1.6M12 10.2v4.6l-3.2 5.8M12 14.8l3.2 5.8" /></>);
export const IcClipboardCheck = make(<><rect x="5" y="4.5" width="14" height="16.5" rx="2.4" /><path d="M9 4.5v-1h6v1M9 13.2l2.4 2.4 4-4.6" /></>);
export const IcDices = make(<><rect x="3.5" y="3.5" width="17" height="17" rx="4" />{[dot(8.5, 8.5), dot(15.5, 8.5), dot(12, 12), dot(8.5, 15.5), dot(15.5, 15.5)]}</>);
export const IcFlaskConical = make(<path d="M9 3.5h6M10 3.5v5.6L4.6 18.6a1.7 1.7 0 0 0 1.5 2.5h11.8a1.7 1.7 0 0 0 1.5-2.5L14 9.1V3.5M7.4 14.6h9.2" />);
export const IcBookOpen = make(<path d="M3 5.6C5.8 4.5 9.2 4.7 12 6.6c2.8-1.9 6.2-2.1 9-1v12.8c-2.8-1.1-6.2-.9-9 1-2.8-1.9-6.2-2.1-9-1zM12 6.6v12.8" />);

// ---- topics ----
export const IcBlocks = make(<><rect x="3.5" y="12.5" width="8" height="8" rx="1.6" /><rect x="12.5" y="12.5" width="8" height="8" rx="1.6" /><rect x="8" y="3.5" width="8" height="8" rx="1.6" /></>);
export const IcCoffee = make(<path d="M4.5 9h11v4.6a4.6 4.6 0 0 1-4.6 4.6h-1.8A4.6 4.6 0 0 1 4.5 13.6zM15.5 10h1.8a2.4 2.4 0 0 1 0 4.8h-1.8M8 3.5v2.5M12 3.5v2.5M4 21h12" />);
export const IcDatabase = make(<><ellipse cx="12" cy="5.8" rx="7.5" ry="2.9" /><path d="M4.5 5.8v12.4c0 1.6 3.4 2.9 7.5 2.9s7.5-1.3 7.5-2.9V5.8M4.5 12c0 1.6 3.4 2.9 7.5 2.9s7.5-1.3 7.5-2.9" /></>);
export const IcShieldCheck = make(<path d="M12 3l7.5 3v5.6c0 4.4-3 7.8-7.5 9.4-4.5-1.6-7.5-5-7.5-9.4V6zM8.6 12l2.5 2.5 4.4-4.9" />);
export const IcNetwork = make(<><circle cx="12" cy="5" r="2.4" /><circle cx="5.5" cy="18.5" r="2.4" /><circle cx="18.5" cy="18.5" r="2.4" /><path d="M12 7.4v4.1M12 11.5H5.5v4.6M12 11.5h6.5v4.6" /></>);
export const IcContainer = make(<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12v9M4.2 7.6L12 12l7.8-4.4" />);
export const IcGitBranch = make(<><circle cx="6" cy="5.5" r="2.2" /><circle cx="6" cy="18.5" r="2.2" /><circle cx="18" cy="8.5" r="2.2" /><path d="M6 7.7v8.6M18 10.7c0 4.4-5.6 3.6-11 6.1" /></>);
export const IcCloud = make(<path d="M7.2 18.5a4.6 4.6 0 0 1-.6-9.2 6 6 0 0 1 11.6 1.3 3.9 3.9 0 0 1-.7 7.9z" />);
export const IcLayers = make(<path d="M12 3.5l9 4.8-9 4.8-9-4.8zM3.6 12.6l8.4 4.5 8.4-4.5M3.6 16.8l8.4 4.5 8.4-4.5" />);
export const IcLeaf = make(<path d="M5 19.5c-.5-8.5 4.5-14.5 14.5-14.5.5 9-4.5 15-12.5 14.5M5 19.5l8-8" />);

// ---- lab chrome ----
export const IcArrowLeft = make(<path d="M19.5 12h-15M10.5 6l-6 6 6 6" />);
export const IcClock = make(<><circle cx="12" cy="12" r="8.6" /><path d="M12 7.2V12l3.2 2" /></>);
export const IcLightbulb = make(<path d="M9.2 17.5h5.6M10 20.5h4M12 3.5a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3.5z" />);
export const IcMaximize = make(<path d="M4 9.5V4h5.5M14.5 4H20v5.5M20 14.5V20h-5.5M9.5 20H4v-5.5" />);
export const IcMinimize = make(<path d="M9.5 4v5.5H4M20 9.5h-5.5V4M14.5 20v-5.5H20M4 14.5h5.5V20" />);
export const IcExpand = IcMaximize;
export const IcZoomIn = make(<><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.6 15.6l4.4 4.4M10.8 8v5.6M8 10.8h5.6" /></>);
export const IcZoomOut = make(<><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.6 15.6l4.4 4.4M8 10.8h5.6" /></>);
export const IcSignal = make(<path d="M4.5 19.5v-3M9.5 19.5v-7M14.5 19.5v-11M19.5 19.5v-15" />);
export const IcSparkles = make(<path d="M10 4.5l1.6 4.4 4.4 1.6-4.4 1.6L10 16.5l-1.6-4.4L4 10.5l4.4-1.6zM18 14.5l.9 2.1 2.1.9-2.1.9L18 20.5l-.9-2.1-2.1-.9 2.1-.9z" />);
export const IcTriangleAlert = make(<path d="M12 4.2L21 19.5H3zM12 10v4.2M12 17.2v.1" />);
export const IcListChecks = make(<path d="M10 6.5h10M10 12h10M10 17.5h10M3.8 6.2l1.4 1.4 2.4-2.8M3.8 11.8l1.4 1.4 2.4-2.8M3.8 17.4l1.4 1.4 2.4-2.8" />);
