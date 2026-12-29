<p align="center"><img src="public/icon-192.png" alt="" width="96" height="96"></p>

# CL Image Editor

Combine, crop and cut out parts of images, right in your browser. Images are processed on your device and never uploaded.

**Try it: https://culuagrok.github.io/CL-ImageEditor/**

| Original | Editing | Result |
| --- | --- | --- |
| <img src="docs/sample-original.png" alt="Sample transfer receipt" width="240"> | <img src="docs/screenshot-editor.png" alt="Editor with the status bar, the sender and the footer marked for removal" width="240"> | <img src="docs/sample-result.png" alt="The same receipt without the removed parts" width="240"> |

The receipt is made up: the bank, names, account numbers and amount are all fictional.

## Features

- **Combine** images vertically or horizontally, with gap, background color and size matching.
- **Crop** freely, by aspect ratio or by exact pixels. Rotate and flip.
- **Cut out** rows or columns from the middle of an image. The remaining parts are joined.
- **Separate**: keep several images apart, edit them all with one template, then save or share each as its own file.
- **Templates**: save a crop with its cut-outs and apply it to similar screenshots with one tap.
- **Export or share** as PNG, JPG or WebP. Images too large for the device can be shrunk or split into several files.
- **Installable** and works offline. On Android, images can be shared straight into the app.
- English and Vietnamese interface.

## Hiding details in a screenshot

1. Add a screenshot and tap **Crop** to remove the status bar and the footer.
2. In **Cut out**, tap **Cut row** and drag the strip over the part to hide.
3. In **Templates**, tap **Save as template**.
4. Next time, add a screenshot, tap the template and then **Share**.

Templates use fixed positions and do not read the image. Check the result before sharing, because longer text can push content down. Templates are stored in the browser on each device.

<img src="docs/screenshot-main.png" alt="Main screen with a saved template" width="240">

## Development

```sh
npm install
npm run dev       # development server
npm test          # geometry tests
npm run check     # type checking
npm run build     # production build in dist/
npm run preview   # serve the build, including the service worker
```

Built with Svelte 5, TypeScript, Vite and the Canvas API. There is no backend.

| Path | Purpose |
| --- | --- |
| `src/lib/geometry.ts` | Crop, cut, rotate, layout and split calculations |
| `src/lib/image.ts` | Decoding, drawing and encoding with Canvas |
| `src/lib/export.ts` | Creating and sharing files |
| `src/lib/store.svelte.ts`, `src/lib/db.ts` | Image list, kept in IndexedDB |
| `src/lib/templates.svelte.ts` | Saved templates, kept in localStorage |
| `src/lib/i18n.svelte.ts` | Interface text; add languages here |
| `src/components/` | Interface |
| `public/share-target-sw.js` | Receives images from the Android share menu |

Every push to `main` runs the tests, builds the app and deploys it to GitHub Pages.

## License

[MIT](LICENSE)
