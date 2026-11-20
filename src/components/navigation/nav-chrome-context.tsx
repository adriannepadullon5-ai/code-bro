import { createContext, useContext, type ReactNode } from 'react';

type NavChrome = {
  /** Opens the phone drawer; absent outside an authenticated app shell. */
  openDrawer: () => void;
};

const NavChromeContext = createContext<NavChrome | null>(null);

export function NavChromeProvider({
  openDrawer,
  children,
}: {
  openDrawer: () => void;
  children: ReactNode;
}) {
  return <NavChromeContext.Provider value={{ openDrawer }}>{children}</NavChromeContext.Provider>;
}

export function useNavChrome(): NavChrome | null {
  return useContext(NavChromeContext);
}
