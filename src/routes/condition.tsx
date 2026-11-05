import { createFileRoute, redirect } from "@tanstack/react-router";

// The source app's /condition screen is served at "/" in this copy; keep the
// imported "3D" nav links (which point at /condition) working.
export const Route = createFileRoute("/condition")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
