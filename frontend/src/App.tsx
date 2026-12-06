import { QueryClient, QueryClientProvider, type DefaultOptions } from "@tanstack/react-query";
import { useEffect } from "react";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { MissingRecord } from "./components/MissingRecord";
import { Shell } from "./components/Shell";
import { SignIn } from "./components/SignIn";
import { Contact } from "./crm/pages/Contact";
import { Dashboard } from "./crm/pages/Dashboard";
import { Contacts } from "./crm/pages/Contacts";
import { Deal } from "./crm/pages/Deal";
import { Deals } from "./crm/pages/Deals";
import { Organization } from "./crm/pages/Organization";
import { Organizations } from "./crm/pages/Organizations";
import { Pipeline } from "./crm/pages/Pipeline";
import { Search } from "./crm/Search";
import { useMeta } from "./crm/queries";
import { onSignedOut, useSession } from "./lib/auth";

// TanStack Query would pause on the browser's own online flag, which is only a guess: it can say
// offline while the backend still answers, as with dev:local or some VPNs. Requests always go out, and
// the app judges the connection by whether replies come back, as ConnectionMessage shows.
export const queryDefaults: DefaultOptions = {
  queries: { networkMode: "always", retry: false, refetchOnWindowFocus: true },
  mutations: { networkMode: "always" },
};

export const queryClient = new QueryClient({ defaultOptions: queryDefaults });

function AppShell() {
  useMeta(); // Fetched early, because it never changes and forms need it straight away.
  return <Shell search={<Search />} />;
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <Dashboard /> },
      { path: "/organizations", element: <Organizations /> },
      { path: "/organizations/:id", element: <Organization /> },
      { path: "/contacts", element: <Contacts /> },
      { path: "/contacts/:id", element: <Contact /> },
      { path: "/deals", element: <Deals /> },
      { path: "/deals/:id", element: <Deal /> },
      { path: "/pipeline", element: <Pipeline /> },
      { path: "*", element: <MissingRecord word="page" to="/" section="Dashboard" /> },
    ],
  },
]);

/**
 * Shows nothing until the stored sign-in has been read, so someone signed in never sees the sign-in screen
 * flash. It never navigates, so the address asked for is still there after signing in.
 */
function SignInGate() {
  const session = useSession();
  if (session === "unknown") return null;
  if (session === "signed-out") return <SignIn />;
  return <RouterProvider router={router} />;
}

export function App() {
  // Whoever signs in next must see nothing the last person read.
  useEffect(() => onSignedOut(() => queryClient.clear()), []);
  return (
    <QueryClientProvider client={queryClient}>
      <SignInGate />
    </QueryClientProvider>
  );
}
