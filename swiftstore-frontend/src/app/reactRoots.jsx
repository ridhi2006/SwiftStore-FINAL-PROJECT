import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App } from '../App.jsx';

const mainRoot = createRoot(document.getElementById('app'));
const overlayRoot = createRoot(document.getElementById('overlay-root'));
export function paint(screen, route, dialog, dialogKey) {
  flushSync(() => {
    mainRoot.render(<App screen={screen} route={route} />);
    overlayRoot.render(<React.Fragment key={dialogKey}>{dialog}</React.Fragment>);
  });
}
export function mountDialog(host, content) {
  const root = createRoot(host);
  flushSync(() => root.render(content));
  return () => { root.unmount(); host.remove(); };
}
export function clearOverlay() { flushSync(() => overlayRoot.render(null)); }
