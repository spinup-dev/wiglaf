export type AppIconProps = {
  service: string;
  /** The icon the service gives out. Without it, a known service uses its sign and the rest use the link sign. */
  iconUrl?: string;
  label?: string;
};

const MAIL_ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSI+PHBhdGggZmlsbD0iI0Q5NDMyRiIgZD0ibTIgOC4wMTFsOC4yNDMgNS45NTRjMS4xMzIuNzUxIDIuMzgyLjc1MSAzLjUxNCAwTDIyIDguMDExVjE3Yy0uMDIyLjY3LS4yMTIgMS4yOTgtLjYyNSAxLjgzM2MtLjU3OS43NDktMS40NDIgMS4xMzYtMi4zNzUgMS4xNjdINWMtMS43MDgtLjA1Ny0yLjk0My0xLjI5Mi0zLTNabTE5LjcyMi0yLjI2N2wtOS4xMzYgNi42YTEuMDQgMS4wNCAwIDAgMS0xLjE3MiAwbC05LjEzNy02LjZDMi44NzQgNC42NCAzLjcyMyA0LjA0MiA1IDRoMTRjMS4yNzYuMDQyIDIuMTI1LjY0IDIuNzIyIDEuNzQ0Ii8+PC9zdmc+';
const LINK_ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSI+PHBhdGggZmlsbD0iIzRCNTE1QyIgZD0iTTE0LjE3NSA3Ljk2NmMxLjIwMi4xNjggMi4yNTMuNzMxIDMuMTI4IDEuNTU5bDMuMTgyIDMuMTgyYy40MzkuNDY0LjgxMS45NTggMS4wODUgMS41MzhjMS4zOTQgMi45NDYtLjEwNCA2LjQ5OS0zLjE5MSA3LjU1NWMtMi4wNDYuNy00LjEyMS4xNDgtNS42NzItMS4zMTVsLTEuMDYxLTEuMDYxYy0uNDA0LS40NDctLjU2Mi0xLjA1MS0uMzI5LTEuNjI1YTEuNSAxLjUgMCAwIDEgLjgyNi0uODI2Yy41NzMtLjIzMyAxLjE3Ny0uMDc1IDEuNjI1LjMzYy41MzQuNDgzIDEuMDI5IDEuMTg4IDEuNzA5IDEuNTI5YzEuNjUxLjgyOCAzLjYxOS0uMzkgMy42MTktMi4yMzZjMC0uNjc5LS4yNzgtMS4yNzYtLjczMi0xLjc2OGwtMy4xODItMy4xODJjLTEuMDU2LS45NjktMi4wNDMtLjg3Mi0zLjI1Ny0uMzA4Yy0uMzYxLjE2OC0uNzUxLjM5NC0xLjE2Mi4zOTFjLS4zNTEtLjAwMy0uNjQzLS4xOTctLjg4NC0uNDM3Yy0uMjE1LS4yMTMtLjQxMy0uNDctLjQ5Ni0uNzY2Yy0uMzk1LTEuNDA2IDIuMDk1LTIuMzU1IDMuMDY4LTIuNTI4YTUuNiA1LjYgMCAwIDEgMS43MjQtLjAzMm0tNi4xNjktNi4wM2MxLjI2My4xMzkgMi4zNzEuNzEzIDMuMjg3IDEuNTc4bDEuMDYgMS4wNjFjLjQ3NC41MjQuNTk1IDEuMjc3LjE5MyAxLjg4NmExLjUxNiAxLjUxNiAwIDAgMS0yLjA3OS40MjdsLS4yMzUtLjE5MmwtMS4wNjEtMS4wNmMtLjY4Ny0uNjM1LTEuNjE2LS45MDQtMi41MjUtLjYxNmEyLjUyNSAyLjUyNSAwIDAgMC0xLjcxMyAyLjc2NmMuMDgzLjUzOC4zMzguOTkuNzAzIDEuMzg1bDMuMTgyIDMuMTgyYy40Mi4zODYuOTA0LjY0OSAxLjQ3Ny43MTVjLjQxNi4wNDkuODEzLS4wMTUgMS4yMDQtLjE1NWMuNjU4LS4yMzYgMS40MzktLjg4NyAyLjE2OC0uNTQzYy4zNTMuMTY2LjY3LjUwOS44NDguODUyYy43MDUgMS4zNTktMS40MzcgMi4zNy0yLjQwMiAyLjY0OGE1LjUgNS41IDAgMCAxLTEuMTM4LjIwMWMtMS42MTIuMTE1LTMuMTE2LS40OTctNC4yNzgtMS41OTdsLTMuMTgyLTMuMTgyYy0uODY1LS45MTYtMS40NC0yLjAyMy0xLjU3OC0zLjI4NmMtLjM4Mi0zLjQ4MyAyLjU4Ny02LjQ1MiA2LjA2OS02LjA3Ii8+PC9zdmc+';

const KNOWN: Readonly<Record<string, string>> = {
  gmail: MAIL_ICON,
  google: MAIL_ICON,
  email: MAIL_ICON,
};

/** Another company's app. It shows the icon that service gives out, or the link sign. Never a letter. */
export const AppIcon = ({ service, iconUrl, label }: AppIconProps) => {
  const source = iconUrl ?? KNOWN[service.toLowerCase()] ?? LINK_ICON;
  return (
    <span
      data-part="app"
      data-picture=""
      className="relative flex shrink-0 size-40 items-center justify-center rounded-button bg-white border border-app-line shadow-rest"
    >
      <img src={source} alt={label ?? ''} className="flex shrink-0 size-23" />
    </span>
  );
};
