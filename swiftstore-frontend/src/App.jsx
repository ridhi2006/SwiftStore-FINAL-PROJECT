import React from 'react';
import { Navbar, Footer } from './components/Layout.jsx';

export function App({ screen, route }) {
  return <><Navbar /><React.Fragment key={route}>{screen}</React.Fragment><Footer /></>;
}
