import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Tooltip from '@radix-ui/react-tooltip';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/manrope';
import './styles.css';
import './dashboard.css';
import './studio.css';
import './workspace.css';
import './editorControls.css';
import './designSystem.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={340} skipDelayDuration={120}>
        <App />
      </Tooltip.Provider>
    </MotionConfig>
  </React.StrictMode>,
);
