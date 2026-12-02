import { lazy, Suspense, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { parseGameIdFromPath } from './bootPresentation';
import { t } from './uiLanguage';
import { registerServiceWorker } from './pwa/register';
// Stylesheets stay in the order the single bundle used: the player's own sheets
// first, then the shared ones, so no rule changes which one wins.
import './characterPresentation.css';
import './characterEmotes.css';
import './cinematic.css';
import './styles.css';
import './launcher.css';
import './titleScene.css';
import './choiceLayout.mobile.css';
import './promptLayout.css';
import './gameInterface.css';
import './immersiveStory.css';
import './dialoguePerspective.css';

// The library and the player are separate chunks: the library never downloads
// the story engine, and a game page never downloads the carousel.
const App = lazy(async () => {
  const [app, promptLayout] = await Promise.all([import('./App'), import('./promptLayout')]);
  promptLayout.initializePromptLayout();
  return app;
});
const Launcher = lazy(() => import('./Launcher'));

// Production only; in dev this unregisters any worker left from a preview build.
void registerServiceWorker();

function GameBootFallback() {
  return (
    <div className="game-route-boot" role="status" aria-live="polite" aria-label={t('게임 화면 준비 중')}>
      <span className="game-route-boot-mark" aria-hidden="true">YAVN</span>
    </div>
  );
}

function Root() {
  const [isGameRoute] = useState(() => Boolean(parseGameIdFromPath(window.location.pathname)));
  const [zip, setZip] = useState<File | null>(null);

  if (isGameRoute || zip) {
    return (
      <Suspense fallback={<GameBootFallback />}>
        <App initialZip={zip ?? undefined} />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={null}>
      <Launcher onOpenZip={setZip} />
    </Suspense>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Root />);
