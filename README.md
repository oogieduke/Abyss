# Abyss — Aquarium immersif

Aquarium 3D temps réel créé avec React, Three.js et des shaders GLSL procéduraux. Aucun modèle, texture ou service externe n’est requis.

## Démo en ligne

[**Ouvrir l’aquarium Abyss**](https://oogieduke.github.io/Abyss/)

## Lancer le projet

```bash
npm install
npm run dev
```

Le serveur de développement écoute uniquement sur `127.0.0.1`.

## Build de production

```bash
npm run build
npm run preview
```

## Fonctionnalités

- Eau animée, caustiques, rayons lumineux, brouillard sous-marin et post-traitement avec bloom
- Poissons procéduraux avec écailles irisées, nageoires animées et trajectoires autonomes
- Nourrissage interactif avec recherche et consommation de la nourriture
- Plantes souples réagissant au courant, roches, sable, particules et bulles instanciées
- Ambiances lagon et nuit, réglage de la luminosité et pause de la simulation
- Caméra orbitale, sélection des espèces, plein écran et son ambiant Web Audio
- Interface responsive pour desktop et mobile

## Structure

- `src/aquarium/AquariumScene.js` : scène, simulation et interactions Three.js
- `src/aquarium/shaders.js` : shaders de l’eau, du sable, des poissons et des plantes
- `src/App.jsx` : interface et contrôles
- `src/styles.css` : habillage responsive
