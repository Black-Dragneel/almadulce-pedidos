import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { SesionProvider } from './context/Sesion';
import { AvisosProvider } from './context/Avisos';
import { CarritoProvider } from './context/Carrito';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SesionProvider>
        <AvisosProvider>
          <CarritoProvider>
            <App />
          </CarritoProvider>
        </AvisosProvider>
      </SesionProvider>
    </BrowserRouter>
  </StrictMode>,
);
