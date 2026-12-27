# Portfolio

Static site for GitHub Pages, no build step. Preview with `python3 -m http.server`.

## Adding a project's media

Put files in `media/<project-id>/` and edit its entry in `js/projects.js`:

```js
aspect: '16 / 9',                       // shape of the footage; shown whole in the media view
video: 'media/frever/reel.mp4',         // poster is loaded from reel.jpg next to it
stack: 'Unity, C#, Zenject',
features: ['Live season events'],         // short: the parts that were built (or `about: '...'` instead)
shots: ['media/frever/1.jpg'],          // an empty list shows placeholders
shotAspect: '9 / 16',                   // optional, when screenshots differ from the reel
```

Cards in `MORE` take `video` or a still `image`; with neither they show a placeholder.
Reels are silent. Raw recordings and CVs stay in the gitignored `projectMedia/` and `cv/`.

GitHub rejects files over 100 MB; encode reels as H.264 MP4 with `-movflags +faststart`.

The background is a dot grid lit by glows that move with scrolling, see `js/dots.js`.
