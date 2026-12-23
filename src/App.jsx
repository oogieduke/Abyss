import { useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Fish,
  Leaf,
  Maximize2,
  Minimize2,
  Moon,
  MousePointer2,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import AquariumScene, { AQUARIUM_SPECIES } from './aquarium/AquariumScene.js';

export default function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const feedTimerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(true);
  const [bubbles, setBubbles] = useState(true);
  const [sound, setSound] = useState(false);
  const [mood, setMood] = useState('lagoon');
  const [current, setCurrent] = useState(0.45);
  const [brightness, setBrightness] = useState(1);
  const [selected, setSelected] = useState(null);
  const [feeding, setFeeding] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const scene = new AquariumScene(mountRef.current, {
      onReady: () => {
        if (mounted) setReady(true);
      },
      onSelectFish: (fish) => {
        if (mounted) setSelected(fish);
      },
    });
    sceneRef.current = scene;
    return () => {
      mounted = false;
      clearTimeout(feedTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => document.removeEventListener('fullscreenchange', handleFullscreen);
  }, []);

  const toggleRunning = () => {
    const next = !running;
    setRunning(next);
    sceneRef.current?.setRunning(next);
  };

  const toggleBubbles = () => {
    const next = !bubbles;
    setBubbles(next);
    sceneRef.current?.setBubbles(next);
  };

  const toggleMood = () => {
    const next = mood === 'lagoon' ? 'night' : 'lagoon';
    setMood(next);
    sceneRef.current?.setMood(next);
  };

  const toggleSound = () => {
    const enabled = sceneRef.current?.toggleSound();
    setSound(Boolean(enabled));
  };

  const feedFish = () => {
    if (!running) {
      setRunning(true);
      sceneRef.current?.setRunning(true);
    }
    sceneRef.current?.feed();
    setFeeding(true);
    clearTimeout(feedTimerRef.current);
    feedTimerRef.current = setTimeout(() => setFeeding(false), 2400);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreen(false);
    }
  };

  const updateCurrent = (value) => {
    setCurrent(value);
    sceneRef.current?.setCurrent(value);
  };

  const updateBrightness = (value) => {
    setBrightness(value);
    sceneRef.current?.setBrightness(value);
  };

  const selectSpecies = (species) => {
    const scene = sceneRef.current;
    const index = scene?.fish.findIndex((fish) => fish.species.id === species.id) ?? -1;
    if (index >= 0) scene.focusFish(index);
    setSelected({ ...species, index });
    setPanelOpen(false);
  };

  return (
    <div className="app">
      <div className="scene" ref={mountRef} />
      <div className="interface-shade" />
      <div className="grain" />

      <header className="topbar">
        <div className="brand" aria-label="Abyss, expérience aquatique">
          <div className="brand-mark"><Waves size={22} strokeWidth={1.4} /></div>
          <div className="brand-copy">
            <span className="brand-name">ABYSS</span>
            <span className="brand-subtitle">AQUATIC EXPERIENCE</span>
          </div>
        </div>

        <div className="live-status">
          <span className={`live-dot ${running ? '' : 'paused'}`} />
          <span>{running ? 'ÉCOSYSTÈME EN DIRECT' : 'SIMULATION EN PAUSE'}</span>
          <span className="live-tag">LIVE</span>
        </div>

        <div className="top-actions">
          <button className="icon-button mobile-panel-toggle" onClick={() => setPanelOpen(!panelOpen)} aria-label="Ouvrir les paramètres" title="Paramètres">
            <SlidersHorizontal size={18} />
          </button>
          <button className={`icon-button ${sound ? 'is-active' : ''}`} onClick={toggleSound} aria-label={sound ? 'Couper le son' : 'Activer le son'} title={sound ? 'Couper le son' : 'Son ambiant'}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="icon-button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'} title="Plein écran">
            {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </header>

      <main className="hero">
        <div className="eyebrow"><span /> EXPÉRIENCE IMMERSIVE · 01</div>
        <h1>L’océan,<br /><em>en apesanteur.</em></h1>
        <p>Un écosystème vivant, sculpté par la lumière. Approchez-vous et laissez la surface vous appeler.</p>
        <button className="hero-button" onClick={toggleRunning}>
          <span className="hero-button-icon">{running ? <Pause size={15} /> : <Play size={15} />}</span>
          {running ? 'Suspendre le temps' : 'Réveiller l’écosystème'}
        </button>
      </main>

      <aside className={`ecosystem-panel glass ${panelOpen ? 'is-open' : ''}`}>
        <div className="panel-heading">
          <div>
            <span className="section-kicker">BIODIVERSITÉ</span>
            <h2>L’écosystème</h2>
          </div>
          <button className="panel-close" onClick={() => setPanelOpen(false)} aria-label="Fermer le panneau"><X size={17} /></button>
          <span className="specimen-count">10<br /><small>SPECIMENS</small></span>
        </div>

        <div className="species-list">
          {AQUARIUM_SPECIES.map((species) => (
            <button
              className={`species-button ${selected?.id === species.id ? 'is-selected' : ''}`}
              key={species.id}
              onClick={() => selectSpecies(species)}
              style={{ '--species-color': species.color }}
            >
              <span className="species-dot" />
              <span className="species-name">{species.name}<small>{species.latin}</small></span>
              <span className="species-count">×{species.count}</span>
            </button>
          ))}
        </div>

        {selected && (
          <div className="selected-species" style={{ '--species-color': selected.color || '#efb65a' }}>
            <div className="selected-topline"><Fish size={15} /><span>SPÉCIMEN SÉLECTIONNÉ</span><button onClick={() => setSelected(null)} aria-label="Désélectionner"><X size={13} /></button></div>
            <strong>{selected.name}</strong>
            <span>{selected.latin}</span>
          </div>
        )}

        <div className="water-controls">
          <div className="controls-title"><span>PARAMÈTRES DE L’EAU</span><Leaf size={14} /></div>
          <label className="range-control">
            <span><span><Wind size={13} /> Courant</span><output>{Math.round(current * 100)}%</output></span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={current}
              onChange={(event) => updateCurrent(Number(event.target.value))}
              style={{ '--range-progress': `${current * 100}%` }}
              aria-label="Intensité du courant"
            />
          </label>
          <label className="range-control">
            <span><span><Sun size={13} /> Luminosité</span><output>{Math.round(brightness * 100)}%</output></span>
            <input
              type="range"
              min="0.45"
              max="1.35"
              step="0.01"
              value={brightness}
              onChange={(event) => updateBrightness(Number(event.target.value))}
              style={{ '--range-progress': `${((brightness - 0.45) / 0.9) * 100}%` }}
              aria-label="Luminosité de l’aquarium"
            />
          </label>
        </div>

        <div className="panel-footnote"><span className="tiny-dot" /> Paramètres stables · Cycle naturel</div>
      </aside>

      <div className={`toast ${feeding ? 'is-visible' : ''}`} role="status">
        <Sparkles size={15} /> Les poissons ont repéré la nourriture
      </div>

      <div className="bottom-dock glass" role="toolbar" aria-label="Contrôles de l’aquarium">
        <button className={`feed-button ${feeding ? 'is-feeding' : ''}`} onClick={feedFish}>
          <Fish size={18} />
          <span>{feeding ? 'Nourrissage...' : 'Nourrir les poissons'}</span>
        </button>
        <span className="dock-divider" />
        <button className="dock-button" onClick={toggleRunning} aria-label={running ? 'Mettre en pause' : 'Reprendre'} title={running ? 'Pause' : 'Reprendre'}>
          {running ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <button className={`dock-button ${bubbles ? 'is-active' : ''}`} onClick={toggleBubbles} aria-pressed={bubbles} title="Bulles">
          <Droplets size={17} /><span className="button-label">Bulles</span>
        </button>
        <button className="dock-button" onClick={toggleMood} title={mood === 'lagoon' ? 'Passer à la nuit' : 'Passer au jour'}>
          {mood === 'lagoon' ? <Moon size={17} /> : <Sun size={17} />}
          <span className="button-label">{mood === 'lagoon' ? 'Nuit' : 'Lagon'}</span>
        </button>
        <div className="water-temperature">
          <Thermometer size={16} />
          <div><strong>25,4°C</strong><span>EAU PARFAITE</span></div>
        </div>
      </div>

      <footer className="footer">
        <span><MousePointer2 size={11} /> GLISSEZ POUR EXPLORER <i>·</i> SCROLLEZ POUR VOUS RAPPROCHER</span>
        <span>WEBGL <i>·</i> TEMPS RÉEL <i>·</i> SHADERS PROCÉDURAUX</span>
      </footer>

      <div className={`loader ${ready ? 'is-ready' : ''}`} aria-hidden={ready}>
        <div className="loader-mark"><Waves size={32} strokeWidth={1} /></div>
        <div className="loader-brand">ABYSS</div>
        <span>INITIALISATION DE L’ÉCOSYSTÈME</span>
        <div className="loader-line"><i /></div>
      </div>
    </div>
  );
}
